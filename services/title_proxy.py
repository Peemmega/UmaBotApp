"""Forward a logged-in player's title switch to the bot service."""

import hashlib
import hmac
import json
import os
import time

import httpx
from fastapi.responses import JSONResponse

BOT_PATH = "/titles/active"


async def set_own_active_title(request, *, frontend_url, bot_api_base):
    user = request.session.get("discord_user")
    if not user or not str(user.get("id", "")).isdigit():
        return JSONResponse({"detail": "Authentication required"}, status_code=401)
    origin = request.headers.get("origin", "").rstrip("/")
    if origin and origin != frontend_url.rstrip("/"):
        return JSONResponse({"detail": "Invalid origin"}, status_code=403)
    secret = os.getenv("ADMIN_DATA_SECRET", "")
    if not secret or not bot_api_base:
        return JSONResponse({"detail": "Title service is not configured"}, status_code=503)
    try:
        title_id = (await request.json())["title_id"]
    except (ValueError, TypeError, KeyError):
        return JSONResponse({"detail": "Invalid request body"}, status_code=400)

    body = json.dumps({"user_id": str(user["id"]), "title_id": title_id}, separators=(",", ":")).encode()
    timestamp = str(int(time.time()))
    message = b".".join((timestamp.encode(), b"POST", BOT_PATH.encode(), b"", body))
    signature = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    try:
        async with httpx.AsyncClient(timeout=40.0, follow_redirects=False) as client:
            response = await client.post(
                bot_api_base + BOT_PATH,
                content=body,
                headers={
                    "Content-Type": "application/json",
                    "X-Room-Booking-Timestamp": timestamp,
                    "X-Room-Booking-Signature": signature,
                },
            )
        return JSONResponse(response.json(), status_code=response.status_code, headers={"Cache-Control": "no-store"})
    except (httpx.HTTPError, ValueError):
        return JSONResponse({"detail": "Bot service unavailable"}, status_code=503)
