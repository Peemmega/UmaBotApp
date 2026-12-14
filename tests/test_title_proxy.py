import hashlib
import hmac
import json
import os
import unittest
from unittest.mock import patch

from services import title_proxy


class FakeRequest:
    def __init__(self, user, payload, origin="https://dashboard.example"):
        self.session = {"discord_user": user} if user else {}
        self.headers = {"origin": origin}
        self.payload = payload

    async def json(self):
        return self.payload


class TitleProxyTests(unittest.IsolatedAsyncioTestCase):
    async def test_signs_session_user_and_rejects_others(self):
        calls = []

        class Client:
            def __init__(self, **_kwargs):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                pass

            async def post(self, url, *, content, headers):
                calls.append((url, content, headers))

                class Response:
                    status_code = 200

                    def json(self):
                        return {"active_title_id": "t01"}

                return Response()

        async def send(user, origin="https://dashboard.example"):
            request = FakeRequest(user, {"title_id": "t01", "user_id": "999"}, origin)
            return await title_proxy.set_own_active_title(
                request, frontend_url="https://dashboard.example", bot_api_base="https://bot.example"
            )

        with patch.dict(os.environ, {"ADMIN_DATA_SECRET": "s"}), patch.object(title_proxy.httpx, "AsyncClient", Client):
            self.assertEqual((await send(None)).status_code, 401)
            self.assertEqual((await send({"id": "123"}, "https://other.example")).status_code, 403)
            self.assertEqual((await send({"id": "123"})).status_code, 200)

        self.assertEqual(len(calls), 1)
        url, body, headers = calls[0]
        self.assertEqual(url, "https://bot.example/titles/active")
        self.assertEqual(json.loads(body), {"user_id": "123", "title_id": "t01"})
        message = b".".join((headers["X-Room-Booking-Timestamp"].encode(), b"POST", b"/titles/active", b"", body))
        self.assertEqual(headers["X-Room-Booking-Signature"], hmac.new(b"s", message, hashlib.sha256).hexdigest())


if __name__ == "__main__":
    unittest.main()
