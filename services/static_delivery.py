"""Cheaper delivery of the built frontend.

Railway bills the bytes leaving the container, before the edge compresses them,
so the app compresses text itself and tells browsers what they may keep.
"""

import mimetypes

from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware

# The slim Python image does not know these types and serves them as text/plain.
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("font/ttf", ".ttf")

# Vite puts a content hash in the file name, so a new build gets a new URL.
HASHED_ASSETS = "public, max-age=31536000, immutable"
# Files from public/ keep their name across deploys: cache, but not forever.
MUSIC = "public, max-age=2592000"
PUBLIC_FILES = "public, max-age=86400, stale-while-revalidate=604800"

# Already compressed, and audio must keep byte ranges intact.
_BINARY_SUFFIXES = (".mp3", ".webp", ".png", ".jpg", ".jpeg", ".gif", ".woff2", ".mp4", ".webm")


class CachedStaticFiles(StaticFiles):
    def __init__(self, *args, cache_control: str, **kwargs):
        super().__init__(*args, **kwargs)
        self.cache_control = cache_control

    def file_response(self, *args, **kwargs):
        response = super().file_response(*args, **kwargs)
        response.headers["Cache-Control"] = self.cache_control
        return response


class TextGZipMiddleware:
    """GZip every response except binary files and range requests."""

    def __init__(self, app, minimum_size: int = 1024, compresslevel: int = 5):
        self.app = app
        self.gzip = GZipMiddleware(app, minimum_size=minimum_size, compresslevel=compresslevel)

    async def __call__(self, scope, receive, send):
        compress = (
            scope["type"] == "http"
            and not scope["path"].lower().endswith(_BINARY_SUFFIXES)
            and not any(name == b"range" for name, _ in scope["headers"])
        )
        await (self.gzip if compress else self.app)(scope, receive, send)
