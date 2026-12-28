// Local-only fake login so the dashboard can be tested without Discord OAuth.
//
// Enable on the Vite dev server only:   http://localhost:5173/?dev_login=trainee
// (also: trainer | npc;  disable with ?dev_login=off).  The choice is kept in sessionStorage.
//
// Two modes, chosen automatically from VITE_BOT_API_BASE:
//  - local backend (http://localhost:8000, see run-local-test.bat): real flow against the local
//    SQLite file; the fake user is created in that local DB and writes are allowed.
//  - remote backend: mock player, account/player endpoints skipped, every write blocked.
//
// Safety: `import.meta.env.DEV` is false in production builds, so everything here is dead code
// there. The session never calls the account/player endpoints (a GET /player would CREATE a
// player row on a real backend), and every non-GET request is blocked so a fake user can never
// write to a real database.

import { BOT_API_BASE } from "../api/playerApi";

const STORAGE_KEY = "uma:dev-login";
const ROLES = ["trainee", "trainer", "npc"];

function readRole() {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  const param = new URLSearchParams(window.location.search).get("dev_login");
  if (param === "off") {
    sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
  if (param && ROLES.includes(param)) sessionStorage.setItem(STORAGE_KEY, param);
  const stored = sessionStorage.getItem(STORAGE_KEY);
  return ROLES.includes(stored) ? stored : null;
}

const IS_LOCAL_BACKEND = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(BOT_API_BASE);

// Optional: act as a user cloned into the local DB, set in .env.development.local
// (VITE_DEV_USER_ID / VITE_DEV_USERNAME / VITE_DEV_USER_ROLE). Ignored against a remote backend.
const overrideId = import.meta.env.DEV && IS_LOCAL_BACKEND ? import.meta.env.VITE_DEV_USER_ID : "";
// The app syncs the login role into the DB, so a cloned account keeps its own role
// whatever ?dev_login= says.
const overrideRole = overrideId && ROLES.includes(import.meta.env.VITE_DEV_USER_ROLE) ? import.meta.env.VITE_DEV_USER_ROLE : null;

const requestedRole = readRole();
export const DEV_LOGIN_ROLE = requestedRole && (overrideRole || requestedRole);

/** True when the fake session must not touch the backend at all (mock player + read-only). */
export const DEV_USE_MOCK = Boolean(DEV_LOGIN_ROLE) && !IS_LOCAL_BACKEND;
/** True when the dev role should be applied through the normal (local) backend flow. */
export const DEV_USE_LOCAL_BACKEND = Boolean(DEV_LOGIN_ROLE) && IS_LOCAL_BACKEND;

export const DEV_USER = overrideId
  ? { id: overrideId, username: import.meta.env.VITE_DEV_USERNAME || "Dev Tester" }
  : { id: "999000000000000001", username: "Dev Tester" };

export function clearDevLogin() {
  if (import.meta.env.DEV) sessionStorage.removeItem(STORAGE_KEY);
}

export function buildDevPlayer() {
  return {
    user_id: DEV_USER.id, username: DEV_USER.username,
    speed: 5, stamina: 5, power: 5, gut: 5, wit: 5,
    turf: 5, dirt: 3, sprint: 4, mile: 5, medium: 5, long: 3,
    front: 4, pace: 5, late: 3, end_style: 2,
    stats_point: 12, fans: 1, skill_point: 0,
    profile_image_url: "", profile_image_updated_at: null,
    zone_name: "", zone_image_url: "", zone_points: 0, zone_build: {},
    skill_slot_1: null, skill_slot_2: null, skill_slot_3: null, skill_slot_4: null,
  };
}

export function installDevWriteGuard() {
  if (!DEV_USE_MOCK || window.__umaDevGuard) return;
  window.__umaDevGuard = true;
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const method = String(init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      console.warn(`[dev-login] blocked ${method} ${input instanceof Request ? input.url : input}`);
      return Promise.resolve(new Response(JSON.stringify({ detail: "Blocked: dev login is read-only" }), {
        status: 403, headers: { "Content-Type": "application/json" },
      }));
    }
    return realFetch(input, init);
  };
  const badge = document.createElement("div");
  badge.textContent = `DEV LOGIN · ${DEV_LOGIN_ROLE} · read-only`;
  badge.style.cssText = "position:fixed;z-index:99999;right:8px;bottom:8px;padding:4px 10px;border-radius:999px;background:#e5484d;color:#fff;font:700 11px sans-serif;opacity:.9;pointer-events:none";
  document.body.appendChild(badge);
}
