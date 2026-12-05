from typing import Literal
from pydantic import BaseModel, Field
from .quiz import Question, normalize


class Change(BaseModel):
    action: Literal["edit", "favorite", "archive", "duplicate", "delete"]
    title: str | None = Field(default=None, max_length=120)
    subject: str | None = Field(default=None, max_length=80)
    questions: list[Question] | None = Field(default=None, min_length=1, max_length=30)
    value: bool | None = None


def validate_edit(questions):
    seen = set()
    for q in questions:
        key = normalize(q.question)
        opts = list(map(normalize, q.options))
        ans = list(map(normalize, q.answers))
        if (
            not key
            or key in seen
            or len(q.question) > 1000
            or not ans
            or not all(ans)
            or len(set(ans)) != len(ans)
            or len(set(opts)) != len(opts)
            or not all(opts)
        ):
            raise ValueError("Invalid or duplicate question.")
        if any(len(v) > 1000 for v in q.options + q.answers) or any(
            len(v) > 4000 for v in [q.explanation, q.source, q.evidence]
        ):
            raise ValueError("Question content is too long.")
        seen.add(key)
        if q.kind == "true_false":
            if (
                set(opts) != {"true", "false"}
                or len(ans) != 1
                or not set(ans) <= set(opts)
            ):
                raise ValueError("True/false requires True and False and one answer.")
        elif q.kind in ("multiple_choice", "multiple_select"):
            if (
                len(opts) != 4
                or not set(ans) <= set(opts)
                or len(ans) not in ([1] if q.kind == "multiple_choice" else [2, 3])
            ):
                raise ValueError("Invalid choice answers.")
        elif (
            opts
            or len(ans) > 5
            or (q.kind == "fill_blank" and "____" not in q.question)
        ):
            raise ValueError("Invalid text question.")
