import asyncio, time
from collections import OrderedDict, deque
from fastapi import HTTPException
from starlette.responses import JSONResponse


class RequestLimit:
    def __init__(self, app, max_bytes=11 * 1024 * 1024):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT", "PATCH"):
            return await self.app(scope, receive, send)
        limit = (
            self.max_bytes
            if scope["path"]
            in (
                "/api/documents/extract",
                "/api/quizzes/generate",
                "/api/library/upload",
            )
            else 512 * 1024
        )
        # Buffer only up to the cap, including clients without Content-Length.
        chunks = []
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body = message.get("body", b"")
            size += len(body)
            if size > limit:
                return await JSONResponse(
                    {"detail": "Request exceeds the size limit."}, status_code=413
                )(scope, receive, send)
            chunks.append(body)
            if not message.get("more_body", False):
                break
        sent = False

        async def replay():
            nonlocal sent
            if not sent:
                sent = True
                return {
                    "type": "http.request",
                    "body": b"".join(chunks),
                    "more_body": False,
                }
            return await receive()

        await self.app(scope, replay, send)


class UserLimiter:
    def __init__(self, limit=120, window=60, max_users=5000):
        self.limit = limit
        self.window = window
        self.max_users = max_users
        self.users = OrderedDict()
        self.lock = asyncio.Lock()

    async def check(self, user):
        async with self.lock:
            now = time.monotonic()
            q = self.users.setdefault(user, deque())
            self.users.move_to_end(user)
            while q and q[0] <= now - self.window:
                q.popleft()
            while len(self.users) > self.max_users:
                self.users.popitem(last=False)
            if len(q) >= self.limit:
                raise HTTPException(429, "Too many requests. Try again in a minute.")
            q.append(now)
