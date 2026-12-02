import { APP_BASE_URL } from "./appConfig";

// Race history is read through the web app so the logged-in viewer is
// attached server-side: practice races are only visible to their entrants,
// those entrants' trainers, and admins.
export function fetchRaceHistory(path, options = {}) {
  return fetch(`${APP_BASE_URL}/api${path}`, { credentials: "include", ...options });
}
