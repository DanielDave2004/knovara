import unittest, asyncio
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from app.manage import validate_edit
from app.quiz import Question
from app.security import UserLimiter


class ManagementTests(unittest.TestCase):
    def question(self):
        return Question(
            kind="multiple_choice",
            question="Which option?",
            options=["A", "B", "C", "D"],
            answers=["A"],
            explanation="Explanation",
            source="Edited by student",
            evidence="",
        )

    def test_valid(self):
        validate_edit([self.question()])

    def test_duplicate(self):
        with self.assertRaises(ValueError):
            validate_edit([self.question(), self.question()])

    def test_invalid_answer(self):
        q = self.question()
        q.answers = ["E"]
        with self.assertRaises(ValueError):
            validate_edit([q])

    def test_request_cap(self):
        r = TestClient(app).post(
            "/api/quizzes/00000000-0000-0000-0000-000000000000/manage",
            content=b"x" * (512 * 1024 + 1),
        )
        self.assertEqual(r.status_code, 413)

    def test_management_auth(self):
        r = TestClient(app).post(
            "/api/quizzes/00000000-0000-0000-0000-000000000000/manage",
            json={"action": "delete"},
        )
        self.assertEqual(r.status_code, 401)

    def test_rate_limit(self):
        async def run():
            l = UserLimiter(limit=1)
            await l.check("one")
            await l.check("two")
            with self.assertRaises(HTTPException) as e:
                await l.check("one")
            self.assertEqual(e.exception.status_code, 429)

        asyncio.run(run())
