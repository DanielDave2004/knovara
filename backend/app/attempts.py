from datetime import datetime, timezone, timedelta
from typing import Literal
from uuid import UUID
from random import SystemRandom
import httpx
from fastapi import HTTPException
from pydantic import BaseModel, Field
from .quiz import normalize


class StartAttempt(BaseModel):
    quiz_id: UUID
    mode: Literal["practice", "exam"] = "practice"
    minutes: Literal[0, 5, 10, 15, 20, 30, 60] = 0
    shuffle: bool = False


class Progress(BaseModel):
    answers: dict[str, list[str]] = Field(default_factory=dict, max_length=30)
    flags: list[int] = Field(default_factory=list, max_length=30)
    revision: int = Field(ge=0)
    submit: bool = False


def checked_answers(questions, answers):
    result = {}
    for k, values in answers.items():
        if (
            not k.isascii()
            or not k.isdecimal()
            or len(k) > 2
            or str(int(k)) != k
            or int(k) >= len(questions)
        ):
            raise HTTPException(422, "Invalid question index.")
        q = questions[int(k)]
        if len(values) > (4 if q["kind"] == "multiple_select" else 1) or any(
            len(v) > 1000 for v in values
        ):
            raise HTTPException(422, "Invalid answer.")
        values = [v if q["options"] else v.strip() for v in values if v.strip()]
        if len(set(map(normalize, values))) != len(values):
            raise HTTPException(422, "Duplicate choices.")
        if q["options"] and any(v not in q["options"] for v in values):
            raise HTTPException(422, "Unknown choice.")
        if values:
            result[k] = values
    return result


def grade(questions, answers):
    correct = incorrect = unanswered = 0
    for i, q in enumerate(questions):
        actual = set(map(normalize, answers.get(str(i), [])))
        expected = set(map(normalize, q["answers"]))
        if not actual:
            unanswered += 1
        elif (
            bool(actual & expected)
            if q["kind"] in ("identification", "fill_blank")
            else actual == expected
        ):
            correct += 1
        else:
            incorrect += 1
    return {
        "score": round(100 * correct / len(questions)),
        "correct_count": correct,
        "incorrect_count": incorrect,
        "unanswered_count": unanswered,
    }


def now():
    return datetime.now(timezone.utc)


def expired(row):
    return bool(
        row["deadline"]
        and now() >= datetime.fromisoformat(row["deadline"].replace("Z", "+00:00"))
    )


def public_attempt(row):
    # Exam mode is a self-study UI, not a secure proctored exam: the original quiz remains readable by its owner.
    if row["completed_at"] or row["mode"] == "practice":
        return row
    return {
        **row,
        "questions": [
            {
                k: v
                for k, v in q.items()
                if k not in ("answers", "explanation", "evidence")
            }
            for q in row["questions"]
        ],
    }


async def get_rows(client, url, headers, table, params):
    r = await client.get(url + "/" + table, headers=headers, params=params)
    if not r.is_success:
        raise HTTPException(503, "Attempt database unavailable. Run migration 003.")
    return r.json()


async def get_attempt(client, url, headers, user, id):
    rows = await get_rows(
        client,
        url,
        headers,
        "quiz_attempts",
        {"id": f"eq.{id}", "user_id": f"eq.{user}"},
    )
    if not rows:
        raise HTTPException(404, "Attempt not found.")
    return rows[0]


async def update_attempt(client, url, headers, row, progress=None):
    if row["completed_at"]:
        return row
    end = expired(row)
    if progress and not end:
        if progress.revision != row["revision"]:
            raise HTTPException(409, "Attempt changed. Reload before continuing.")
        answers = checked_answers(row["questions"], progress.answers)
        flags = sorted(set(progress.flags))
        if any(i < 0 or i >= row["total"] for i in flags):
            raise HTTPException(422, "Invalid flag.")
    else:
        answers = row["answers"]
        flags = row["flags"]
    if not progress and not end:
        return row
    patch = {"answers": answers, "flags": flags, "revision": row["revision"] + 1}
    if end or (progress and progress.submit):
        patch.update(grade(row["questions"], answers), completed_at=now().isoformat())
    r = await client.patch(
        url + "/quiz_attempts",
        headers={**headers, "Prefer": "return=representation"},
        params={
            "id": f"eq.{row['id']}",
            "user_id": f"eq.{row['user_id']}",
            "revision": f"eq.{row['revision']}",
            "completed_at": "is.null",
        },
        json=patch,
    )
    if not r.is_success:
        raise HTTPException(503, "Could not save attempt.")
    if not r.json():
        raise HTTPException(409, "Attempt changed. Reload before continuing.")
    return r.json()[0]


async def start_attempt(client, url, headers, user, config):
    filters = {
        "user_id": f"eq.{user}",
        "quiz_id": f"eq.{config.quiz_id}",
        "completed_at": "is.null",
    }
    active = await get_rows(client, url, headers, "quiz_attempts", filters)
    if active:
        previous = await update_attempt(client, url, headers, active[0])
        if not previous["completed_at"]:
            return previous
    quizzes = await get_rows(
        client,
        url,
        headers,
        "quizzes",
        {"id": f"eq.{config.quiz_id}", "user_id": f"eq.{user}"},
    )
    if not quizzes:
        raise HTTPException(404, "Quiz not found.")
    q = quizzes[0]
    questions = q["questions"]
    if not questions:
        raise HTTPException(422, "Quiz has no questions.")
    if config.shuffle:
        rng = SystemRandom()
        rng.shuffle(questions)
        for question in questions:
            rng.shuffle(question["options"])
    row = {
        "user_id": user,
        "quiz_id": str(config.quiz_id),
        "title": q["title"],
        "subject": q.get("subject", "Uncategorized"),
        "questions": questions,
        "total": len(questions),
        "mode": config.mode,
        "deadline": (now() + timedelta(minutes=config.minutes)).isoformat()
        if config.minutes
        else None,
    }
    r = await client.post(
        url + "/quiz_attempts",
        headers={**headers, "Prefer": "return=representation"},
        json=row,
    )
    if r.status_code == 409:
        active = await get_rows(client, url, headers, "quiz_attempts", filters)
        if active:
            return active[0]
    if not r.is_success:
        raise HTTPException(503, "Could not start attempt. Run migration 003.")
    return r.json()[0]
