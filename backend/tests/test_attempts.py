import unittest
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from app.attempts import grade, checked_answers, expired, public_attempt

Q = [
    {"kind": "multiple_choice", "options": ["A", "B"], "answers": ["A"]},
    {"kind": "multiple_select", "options": ["A", "B", "C"], "answers": ["A", "C"]},
    {
        "kind": "identification",
        "options": [],
        "answers": ["SQL", "Structured Query Language"],
    },
    {"kind": "true_false", "options": ["True", "False"], "answers": ["True"]},
    {"kind": "fill_blank", "options": [], "answers": ["key"]},
]


class AttemptTests(unittest.TestCase):
    def test_grade(self):
        self.assertEqual(
            grade(
                Q,
                {
                    "0": ["A"],
                    "1": ["C", "A"],
                    "2": ["  structured QUERY language "],
                    "3": ["False"],
                },
            ),
            {
                "score": 60,
                "correct_count": 3,
                "incorrect_count": 1,
                "unanswered_count": 1,
            },
        )

    def test_multi_exact(self):
        self.assertEqual(grade(Q, {"1": ["A"]})["correct_count"], 0)

    def test_answer_validation(self):
        for a in (
            {"9": ["A"]},
            {"0": ["A", "B"]},
            {"0": ["C"]},
            {"1": ["A", "A"]},
            {"01": ["A"]},
        ):
            with self.assertRaises(HTTPException):
                checked_answers(Q, a)
        self.assertEqual(checked_answers(Q, {"2": [" SQL "], "3": []}), {"2": ["SQL"]})

    def test_deadline(self):
        self.assertTrue(
            expired(
                {
                    "deadline": (
                        datetime.now(timezone.utc) - timedelta(seconds=1)
                    ).isoformat()
                }
            )
        )
        self.assertFalse(expired({"deadline": None}))

    def test_exam_view(self):
        self.assertNotIn(
            "answers",
            public_attempt({"mode": "exam", "completed_at": None, "questions": Q})[
                "questions"
            ][0],
        )
        self.assertIn(
            "answers",
            public_attempt({"mode": "practice", "completed_at": None, "questions": Q})[
                "questions"
            ][0],
        )

    def test_auth(self):
        c = TestClient(app)
        self.assertEqual(
            c.post(
                "/api/attempts/start",
                json={"quiz_id": "00000000-0000-0000-0000-000000000001"},
            ).status_code,
            401,
        )
