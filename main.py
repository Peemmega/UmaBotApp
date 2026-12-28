import os
import requests
import httpx
import sqlite3
import time
import secrets
import json
import hmac
import hashlib

from fastapi import FastAPI, Request
from fastapi.responses import RedirectResponse, JSONResponse, FileResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from dotenv import load_dotenv
import uvicorn
import os
import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2 import OperationalError
from urllib.parse import urlencode
from services.trainer_profile_sync import update_own_trainer_values
from services.title_proxy import set_own_active_title
from services.static_delivery import (
    HASHED_ASSETS,
    MUSIC,
    PUBLIC_FILES,
    CachedStaticFiles,
    TextGZipMiddleware,
)

load_dotenv()

app = FastAPI()
app.add_middleware(TextGZipMiddleware)

# --- 1. การตั้งค่า CORS ---
# เพิ่ม URL ของ Railway ของคุณลงใน list นี้เมื่อ deploy แล้ว
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    # allow_origins=[
    #     "http://localhost:5173",
    #     "https://umaroleplaycommunity.up.railway.app",
    # ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

IS_RAILWAY = os.getenv("RAILWAY_ENVIRONMENT") is not None
MOUNT_PATH = "/app/data" if IS_RAILWAY else "."
DB_NAME = os.path.join(
    MOUNT_PATH, "uma_database.db"
)  # เปลี่ยนชื่อไฟล์ให้ตรงกับใน Volume

CLIENT_ID = os.getenv("CLIENT_ID")
CLIENT_SECRET = os.getenv("CLIENT_SECRET")
REDIRECT_URI = os.getenv("REDIRECT_URI")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
BOT_API_BASE = (os.getenv("BOT_API_BASE") or os.getenv("VITE_BOT_API_BASE") or "").rstrip("/")
DISCORD_GUILD_ID = os.getenv("DISCORD_GUILD_ID")
# Role IDs are intentionally stable across the production and test Discord
# servers. A member may only enter the dashboard with one of these roles.
DISCORD_ACCOUNT_ROLE_MAP = {
    "1551918141989322812": "trainer",
    "1551918275288502323": "trainee",
    "1551918844862406716": "npc",
    "1551919765097021460": "trainer",
    "1551919842787860511": "trainee",
    "1551919922341224507": "npc",
}
DISCORD_ACCOUNT_ROLE_PRIORITY = ("trainer", "npc", "trainee")
# Use a separate, high-entropy value in Railway. Falling back to the OAuth
# secret keeps existing deployments working while they add SESSION_SECRET.
SESSION_SECRET = os.getenv("SESSION_SECRET") or CLIENT_SECRET
SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

DATABASE_URL = os.getenv("DATABASE_URL")

if not SESSION_SECRET:
    raise RuntimeError("SESSION_SECRET or CLIENT_SECRET must be configured")

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    session_cookie="uma_dashboard_session",
    max_age=SESSION_MAX_AGE_SECONDS,
    same_site="lax",
    https_only=IS_RAILWAY,
)


def get_sqlite_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    return conn


def get_postgres_candidates():
    candidates = []
    for env_name in [
        "DATABASE_URL",
        "DATABASE_PUBLIC_URL",
        "POSTGRES_URL",
        "POSTGRES_PUBLIC_URL",
        "PGDATABASE_URL",
    ]:
        value = os.getenv(env_name)
        if value and value not in candidates:
            candidates.append(value)
    return candidates


def get_db_connection():
    if os.path.exists(DB_NAME):
        return get_sqlite_connection()

    errors = []

    for candidate in get_postgres_candidates():
        try:
            return psycopg2.connect(candidate, cursor_factory=RealDictCursor)
        except OperationalError as exc:
            errors.append(f"{candidate.split('@')[-1]} -> {exc}")

    if errors:
        raise RuntimeError(" | ".join(errors))
    raise RuntimeError("No database connection configured")


def close_db_connection(conn):
    if conn:
        conn.close()


def fetch_all(cur):
    rows = cur.fetchall()
    return [dict(row) for row in rows]


def fetch_one(cur):
    row = cur.fetchone()
    return dict(row) if row else None


def get_table_columns(cur, table_name: str):
    connection_module = type(cur.connection).__module__
    if connection_module.startswith("sqlite3"):
        cur.execute(f"PRAGMA table_info({table_name})")
        return {row["name"] for row in fetch_all(cur)}

    cur.execute(
        """
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = %s
        """,
        (table_name,),
    )
    return {row["column_name"] for row in fetch_all(cur)}


def build_player_summary_query(columns):
    def first_available(candidates, default="NULL"):
        for column in candidates:
            if column in columns:
                return column
        return default

    def non_empty(column):
        return f"NULLIF(BTRIM(CAST({column} AS text)), '')"

    user_id_column = first_available(["user_id", "discord_id", "id"])
    username_column = first_available(["username", "name", "display_name"])
    type_column = first_available(["character_type", "player_type", "role"])

    image_candidates = [
        column
        for column in [
            "profile_image_url",
            "avatar_url",
            "avatar",
            "thumbnail",
            "thumnail",
            "image_url",
        ]
        if column in columns
    ]

    select_parts = [
        (
            f"{non_empty(user_id_column)} AS user_id"
            if user_id_column != "NULL"
            else "NULL AS user_id"
        ),
        (
            f"{non_empty(username_column)} AS username"
            if username_column != "NULL"
            else "NULL AS username"
        ),
        (
            "COALESCE("
            + ", ".join(non_empty(column) for column in image_candidates)
            + ") AS image_url"
            if image_candidates
            else "NULL AS image_url"
        ),
        (
            f"COALESCE({non_empty(type_column)}, 'Player') AS type"
            if type_column != "NULL"
            else "'Player' AS type"
        ),
    ]

    order_column = username_column if username_column != "NULL" else user_id_column
    order_sql = order_column if order_column != "NULL" else "1"

    return f"""
        SELECT {", ".join(select_parts)}
        FROM players
        ORDER BY {order_sql}
    """


def build_player_summary_item(row):
    username = str(row.get("username") or "").strip()
    user_id = str(row.get("user_id") or "").strip()
    if not username and not user_id:
        return None

    return {
        "id": user_id or username,
        "name": username or f"Player {user_id}",
        "image_url": row.get("image_url") or "",
        "type": str(row.get("type") or "Player").strip() or "Player",
    }


def get_player_summary_rows(cur):
    columns = get_table_columns(cur, "players")
    cur.execute(build_player_summary_query(columns))
    return fetch_all(cur)


def login_error_redirect(error: str):
    return RedirectResponse(
        f"{FRONTEND_URL.rstrip('/')}?{urlencode({'login_error': error})}"
    )


async def is_discord_guild_member(access_token: str) -> bool:
    """Check the current user's Guild list obtained through Discord OAuth."""
    if not DISCORD_GUILD_ID:
        raise RuntimeError("DISCORD_GUILD_ID is not configured")

    async with httpx.AsyncClient(timeout=10.0) as client:
        guilds_res = await client.get(
            "https://discord.com/api/users/@me/guilds",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        guilds_res.raise_for_status()

    return any(str(guild.get("id")) == DISCORD_GUILD_ID for guild in guilds_res.json())


async def get_discord_account_role(access_token: str) -> str | None:
    """Resolve the app role from the current OAuth user's member roles."""
    if not DISCORD_GUILD_ID:
        raise RuntimeError("DISCORD_GUILD_ID is not configured")

    async with httpx.AsyncClient(timeout=10.0) as client:
        member_res = await client.get(
            f"https://discord.com/api/users/@me/guilds/{DISCORD_GUILD_ID}/member",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        member_res.raise_for_status()

    assigned_roles = {
        DISCORD_ACCOUNT_ROLE_MAP[role_id]
        for role_id in member_res.json().get("roles", [])
        if role_id in DISCORD_ACCOUNT_ROLE_MAP
    }
    return next(
        (role for role in DISCORD_ACCOUNT_ROLE_PRIORITY if role in assigned_roles), None
    )


@app.get("/login")
def login(request: Request):
    if not CLIENT_ID or not REDIRECT_URI:
        return JSONResponse(
            {"detail": "Discord OAuth is not configured"}, status_code=503
        )

    state = secrets.token_urlsafe(32)
    request.session["discord_oauth_state"] = state
    auth_url = "https://discord.com/api/oauth2/authorize?" + urlencode(
        {
            "client_id": CLIENT_ID,
            "redirect_uri": REDIRECT_URI,
            "response_type": "code",
            "scope": "identify guilds guilds.members.read",
            "state": state,
        }
    )
    return RedirectResponse(auth_url)


@app.get("/callback")
async def callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
):
    if error or not code:
        return login_error_redirect("discord_login_cancelled")

    expected_state = request.session.pop("discord_oauth_state", None)
    if (
        not expected_state
        or not state
        or not secrets.compare_digest(expected_state, state)
    ):
        return login_error_redirect("invalid_login_request")

    data = {
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": REDIRECT_URI,
    }
    response = requests.post(
        "https://discord.com/api/oauth2/token", data=data, timeout=10
    )
    if not response.ok:
        return login_error_redirect("discord_login_failed")
    access_token = response.json().get("access_token")
    if not access_token:
        return login_error_redirect("discord_login_failed")

    user_response = requests.get(
        "https://discord.com/api/users/@me",
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=10,
    )
    if not user_response.ok:
        return login_error_redirect("discord_login_failed")

    user_data = user_response.json()
    try:
        if not await is_discord_guild_member(access_token):
            return login_error_redirect("not_a_server_member")
        discord_role = await get_discord_account_role(access_token)
    except httpx.HTTPError:
        return login_error_redirect("guild_check_failed")
    except RuntimeError:
        return login_error_redirect("guild_check_not_configured")

    # The signed, HTTP-only cookie is the web login proof. Do not put a
    # Discord identity in the redirect URL, since users can manufacture it.
    request.session["discord_user"] = {
        "username": user_data["username"],
        "id": user_data["id"],
        "avatar": user_data.get("avatar") or "",
        "discord_role": discord_role,
        "discord_role_checked": True,
    }
    return RedirectResponse(f"{FRONTEND_URL.rstrip('/')}/dashboard/profile")


@app.get("/api/auth/me")
def get_authenticated_discord_user(request: Request):
    user = request.session.get("discord_user")
    if not user:
        return JSONResponse({"detail": "Authentication required"}, status_code=401)
    # Touch the signed session so SessionMiddleware sends a fresh cookie expiry.
    request.session["last_auth_check"] = time.time_ns()
    return {
        "username": user["username"],
        "id": user["id"],
        "avatar": user.get("avatar") or "",
        "discord_role": user.get("discord_role"),
        "discord_role_checked": bool(user.get("discord_role_checked")),
    }


@app.post("/api/profile/aptitudes")
async def update_own_trainer_aptitudes(request: Request):
    return await update_own_trainer_values(request, "aptitudes", frontend_url=FRONTEND_URL, bot_api_base=BOT_API_BASE)


@app.post("/api/profile/stats")
async def update_own_trainer_stats(request: Request):
    return await update_own_trainer_values(request, "stats", frontend_url=FRONTEND_URL, bot_api_base=BOT_API_BASE)


@app.post("/api/titles/active")
async def update_own_active_title(request: Request):
    return await set_own_active_title(request, frontend_url=FRONTEND_URL, bot_api_base=BOT_API_BASE)


@app.post("/api/auth/logout")
def logout(request: Request):
    request.session.clear()
    return {"ok": True}


@app.api_route("/api/room-bookings", methods=["GET", "POST"])
@app.api_route("/api/room-bookings/{booking_path:path}", methods=["GET", "POST"])
async def proxy_room_bookings(request: Request, booking_path: str = ""):
    user = request.session.get("discord_user")
    if not user or not str(user.get("id", "")).isdigit():
        return JSONResponse({"detail": "Authentication required"}, status_code=401)
    origin = request.headers.get("origin", "").rstrip("/")
    if origin and origin != FRONTEND_URL.rstrip("/"):
        return JSONResponse({"detail": "Invalid origin"}, status_code=403)
    if not BOT_API_BASE:
        return JSONResponse({"detail": "Bot service is not configured"}, status_code=503)
    secret = os.getenv("ADMIN_DATA_SECRET", "")
    if not secret:
        return JSONResponse({"detail": "Room booking service is not configured"}, status_code=503)

    path = request.url.path.removeprefix("/api")
    body = await request.body()
    if request.method == "POST":
        try:
            payload = json.loads(body or b"{}")
            if not isinstance(payload, dict):
                raise ValueError("Expected an object")
        except (ValueError, TypeError):
            return JSONResponse({"detail": "Invalid request body"}, status_code=400)
        payload["user_id"] = str(user["id"])
        if path.endswith("/join"):
            payload["username"] = str(user.get("username") or "")
        # Role rules (Trainer/Umamusume/Admin) are enforced by the signed bot API.
        body = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode()
    query_items = list(request.query_params.multi_items())
    if path in {"/room-bookings", "/room-bookings/options"}:
        query_items = [(key, value) for key, value in query_items if key != "user_id"]
        query_items.append(("user_id", str(user["id"])))
    query = urlencode(query_items)
    timestamp = str(int(time.time()))
    message = b".".join((timestamp.encode(), request.method.encode(), path.encode(), query.encode(), body))
    signature = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    url = BOT_API_BASE + path + (f"?{query}" if query else "")
    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            response = await client.request(
                request.method,
                url,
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


@app.get("/api/race-history")
@app.get("/api/race-history/{race_id}")
@app.get("/api/player/{profile_id}/race-history")
@app.get("/api/trainer/{profile_id}/race-history")
async def proxy_race_history(request: Request, race_id: str = "", profile_id: str = ""):
    """Forward race-history reads with the logged-in viewer attached.

    The bot API only shows practice races to their entrants, the entrants'
    trainers and admins, so the viewer id must come from the signed session
    rather than from the browser.
    """
    if not BOT_API_BASE:
        return JSONResponse({"detail": "Bot service is not configured"}, status_code=503)
    secret = os.getenv("ADMIN_DATA_SECRET", "")
    if not secret:
        return JSONResponse({"detail": "Race history service is not configured"}, status_code=503)

    user = request.session.get("discord_user") or {}
    viewer_id = str(user.get("id", ""))
    path = request.url.path.removeprefix("/api")
    query_items = [(key, value) for key, value in request.query_params.multi_items() if key != "viewer_id"]
    if viewer_id.isdigit():
        query_items.append(("viewer_id", viewer_id))
    query = urlencode(query_items)
    timestamp = str(int(time.time()))
    message = b".".join((timestamp.encode(), b"GET", path.encode(), query.encode(), b""))
    signature = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    url = BOT_API_BASE + path + (f"?{query}" if query else "")
    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            response = await client.get(
                url,
                headers={
                    "X-Room-Booking-Timestamp": timestamp,
                    "X-Room-Booking-Signature": signature,
                },
            )
        return JSONResponse(response.json(), status_code=response.status_code, headers={"Cache-Control": "no-store"})
    except (httpx.HTTPError, ValueError):
        return JSONResponse({"detail": "Bot service unavailable"}, status_code=503)


@app.get("/api/bot-stats/")
def get_bot_stats():
    conn = None
    cur = None
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) as total_players FROM players")
        row = fetch_one(cur)
        return {"total_players": row["total_players"] if row else 0}
    except Exception as e:
        return {"error": str(e)}
    finally:
        if cur:
            cur.close()
        close_db_connection(conn)


@app.get("/api/players/summary")
def get_players_summary():
    conn = None
    cur = None
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        rows = get_player_summary_rows(cur)
        players = [player for row in rows if (player := build_player_summary_item(row))]
        return {"players": players}
    except Exception as e:
        return JSONResponse({"detail": str(e)}, status_code=500)
    finally:
        if cur:
            cur.close()
        close_db_connection(conn)


@app.get("/api/players/{user_id}/summary")
def get_player_summary(user_id: str):
    conn = None
    cur = None
    try:
        conn = get_db_connection()
        cur = conn.cursor()
        rows = get_player_summary_rows(cur)
        target_user_id = str(user_id).strip()

        for row in rows:
            player = build_player_summary_item(row)
            if player and str(player["id"]) == target_user_id:
                return player

        return JSONResponse({"detail": "Player not found"}, status_code=404)
    except Exception as e:
        return JSONResponse({"detail": str(e)}, status_code=500)
    finally:
        if cur:
            cur.close()
        close_db_connection(conn)


@app.post("/api/admin-data")
async def proxy_admin_data(request: Request):
    user = request.session.get("discord_user")
    if not user or not str(user.get("id", "")).isdigit():
        return JSONResponse({"detail": "Authentication required"}, status_code=401)
    origin = request.headers.get("origin", "").rstrip("/")
    if not origin or origin != FRONTEND_URL.rstrip("/"):
        return JSONResponse({"detail": "Invalid origin"}, status_code=403)
    secret = os.getenv("ADMIN_DATA_SECRET", "")
    if not secret or not BOT_API_BASE:
        return JSONResponse({"detail": "Admin data service is not configured"}, status_code=503)
    try:
        raw = await request.body()
        if len(raw) > 1024 * 1024:
            return JSONResponse({"detail": "Request too large"}, status_code=413)
        data = json.loads(raw)
        if not isinstance(data, dict) or data.get("operation") not in {"check", "tables", "rows", "update", "export"}:
            raise ValueError("Invalid request")
        data["user_id"] = str(user["id"])
        body = json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode()
        timestamp = str(int(time.time()))
        signature = hmac.new(secret.encode(), timestamp.encode() + b"." + body, hashlib.sha256).hexdigest()
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=False) as client:
            response = await client.post(BOT_API_BASE + "/internal/admin-data", content=body, headers={"Content-Type": "application/json", "X-Admin-Timestamp": timestamp, "X-Admin-Signature": signature})
        if data["operation"] == "export" and response.is_success:
            return Response(response.content, media_type="application/vnd.sqlite3", headers={"Cache-Control": "no-store", "Content-Disposition": 'attachment; filename="admin-data.sqlite3"'})
        return JSONResponse(response.json(), status_code=response.status_code, headers={"Cache-Control": "no-store"})
    except (ValueError, TypeError):
        return JSONResponse({"detail": "Invalid request or response"}, status_code=400)
    except httpx.HTTPError:
        return JSONResponse({"detail": "Bot service unavailable"}, status_code=503)


@app.get("/admin-data.css")
@app.get("/admin-data.js")
def admin_data_asset(request: Request):
    filename = request.url.path.lstrip("/")
    root = "dist" if os.path.exists("dist") else os.path.join("uma-dashboard-ui", "dist")
    return FileResponse(os.path.join(root, filename), headers={"Cache-Control": "no-store"})


@app.get("/admin-data")
def admin_data_page(request: Request):
    if not request.session.get("discord_user"):
        return RedirectResponse("/login")
    path = os.path.join("dist" if os.path.exists("dist") else os.path.join("uma-dashboard-ui", "dist"), "admin-data.html")
    return FileResponse(path, headers={"Cache-Control": "no-store"})


# The OAuth token exchange must use the exact same URI used to start OAuth.
# Keep it environment-specific so Test does not exchange with the Production URI.
MOBILE_REDIRECT_URI = f"{FRONTEND_URL.rstrip('/')}/callback/mobile"


async def exchange_discord_code_and_get_user(code: str, redirect_uri: str):
    async with httpx.AsyncClient() as client:
        token_res = await client.post(
            "https://discord.com/api/oauth2/token",
            data={
                "client_id": CLIENT_ID,
                "client_secret": CLIENT_SECRET,
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri,
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )

        token_res.raise_for_status()
        token_data = token_res.json()

        access_token = token_data["access_token"]

        user_res = await client.get(
            "https://discord.com/api/users/@me",
            headers={"Authorization": f"Bearer {access_token}"},
        )

        user_res.raise_for_status()
        return user_res.json(), access_token


@app.get("/callback/mobile")
async def discord_mobile_callback(code: str):
    try:
        user, access_token = await exchange_discord_code_and_get_user(
            code,
            redirect_uri=MOBILE_REDIRECT_URI,
        )
        if not await is_discord_guild_member(access_token):
            return RedirectResponse("umadnd://callback?error=not_a_server_member")
        discord_role = await get_discord_account_role(access_token)
    except (httpx.HTTPError, RuntimeError):
        return RedirectResponse("umadnd://callback?error=discord_login_failed")
    params = urlencode(
        {
            "username": user["username"],
            "id": user["id"],
            "avatar": user.get("avatar") or "",
            "discord_role": discord_role or "",
            "login_nonce": str(time.time_ns()),
        }
    )

    return RedirectResponse(f"umadnd://callback?{params}")


# --- 4. Serve Frontend (เฉพาะเมื่อ Deploy ขึ้น Railway) ---

# ต้องวางไว้หลัง API เสมอเพื่อไม่ให้ขวางทาง Route อื่น
FRONTEND_DIST = (
    "dist" if os.path.exists("dist") else os.path.join("uma-dashboard-ui", "dist")
)

if os.path.exists(FRONTEND_DIST):
    app.mount(
        "/assets",
        CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "assets"), cache_control=HASHED_ASSETS),
        name="assets",
    )
    if os.path.exists(os.path.join(FRONTEND_DIST, "tcg")):
        app.mount(
            "/tcg",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "tcg"), cache_control=PUBLIC_FILES),
            name="tcg-assets",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "mobs")):
        app.mount(
            "/mobs",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "mobs"), cache_control=PUBLIC_FILES),
            name="mob-assets",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "race_bg")):
        app.mount(
            "/race_bg",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "race_bg"), cache_control=PUBLIC_FILES),
            name="race-bg-assets",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "race_ranking")):
        app.mount(
            "/race_ranking",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "race_ranking"), cache_control=PUBLIC_FILES),
            name="race-ranking-assets",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "role_selection_banner")):
        app.mount(
            "/role_selection_banner",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "role_selection_banner"), cache_control=PUBLIC_FILES),
            name="role-selection-banners",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "eventBanners")):
        app.mount(
            "/eventBanners",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "eventBanners"), cache_control=PUBLIC_FILES),
            name="event-banners",
        )
    if os.path.exists(os.path.join(FRONTEND_DIST, "music")):
        app.mount(
            "/music",
            CachedStaticFiles(directory=os.path.join(FRONTEND_DIST, "music"), cache_control=MUSIC),
            name="music-assets",
        )

    @app.get("/{full_path:path}")
    async def serve_react(full_path: str):
        # รายการ path ที่เป็น API/Auth ไม่ต้องส่งไฟล์ index.html
        if full_path.startswith("api") or full_path in ["login", "callback"]:
            return JSONResponse({"error": "Not Found"}, status_code=404)
        return FileResponse(
            os.path.join(FRONTEND_DIST, "index.html"),
            headers={"Cache-Control": "no-store, max-age=0", "Pragma": "no-cache"},
        )


if __name__ == "__main__":

    # Railway จะส่งค่า PORT มาให้ผ่าน Environment Variable
    port = int(os.getenv("PORT", 8080))
    uvicorn.run(app, host="0.0.0.0", port=port)
