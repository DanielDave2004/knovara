import unittest
from app.quiz import Settings, Quiz, Question, validate_quiz, select_sections


class QuizTest(unittest.TestCase):
    def setUp(self):
        self.settings = Settings(count=5, types=["multiple_choice"])
        self.sections = [
            {"source": "Page 1", "text": "A primary key uniquely identifies a row."}
        ]
        self.quiz = Quiz(
            title="DB",
            subject="SQL",
            questions=[
                Question(
                    kind="multiple_choice",
                    question=f"Question {i}",
                    options=["A", "B", "C", "D"],
                    answers=["A"],
                    explanation="Explanation",
                    source="Page 1",
                    evidence="A primary key uniquely identifies a row.",
                )
                for i in range(5)
            ],
        )

    def test_valid(self):
        self.assertEqual(
            validate_quiz(self.quiz, self.settings, self.sections), self.quiz
        )

    def test_duplicate(self):
        self.quiz.questions[1].question = self.quiz.questions[0].question
        with self.assertRaises(ValueError):
            validate_quiz(self.quiz, self.settings, self.sections)

    def test_evidence(self):
        self.quiz.questions[0].evidence = "Fabricated quotation"
        with self.assertRaises(ValueError):
            validate_quiz(self.quiz, self.settings, self.sections)

    def test_bad_answer(self):
        self.quiz.questions[0].answers = ["E"]
        with self.assertRaises(ValueError):
            validate_quiz(self.quiz, self.settings, self.sections)

    def test_sampling(self):
        result = select_sections(
            [{"source": str(i), "text": "x" * 2000} for i in range(40)]
        )
        self.assertLessEqual(sum(len(x["text"]) for x in result), 12000)
        self.assertEqual(result[-1]["source"], "39")


import json, os, httpx
from unittest.mock import patch
from fastapi import HTTPException
from app.quiz import generate


class GeminiTest(unittest.IsolatedAsyncioTestCase):
    async def test_generation(self):
        fixture = QuizTest()
        fixture.setUp()

        def handler(request):
            self.assertEqual(request.url.host, "generativelanguage.googleapis.com")
            self.assertTrue(
                request.url.path.endswith("/gemini-3.5-flash-lite:generateContent")
            )
            self.assertEqual(request.headers["x-goog-api-key"], "test-key")
            payload = json.loads(request.content)
            self.assertEqual(
                payload["generationConfig"]["responseMimeType"], "application/json"
            )
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "finishReason": "STOP",
                            "content": {
                                "parts": [
                                    {"thought": True, "text": "ignored"},
                                    {"text": fixture.quiz.model_dump_json()},
                                ]
                            },
                        }
                    ]
                },
            )

        with patch.dict(
            os.environ,
            {"GEMINI_API_KEY": "test-key", "GEMINI_MODEL": "gemini-3.5-flash-lite"},
        ):
            async with httpx.AsyncClient(
                transport=httpx.MockTransport(handler)
            ) as client:
                self.assertEqual(
                    await generate(client, fixture.settings, fixture.sections),
                    fixture.quiz,
                )

    async def test_quota(self):
        fixture = QuizTest()
        fixture.setUp()
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test-key"}):
            async with httpx.AsyncClient(
                transport=httpx.MockTransport(lambda r: httpx.Response(429))
            ) as client:
                with self.assertRaises(HTTPException) as error:
                    await generate(client, fixture.settings, fixture.sections)
                self.assertEqual(error.exception.status_code, 429)
