import { DEFAULT_AVATAR_URL, toAbsoluteBotUrl } from "../../utils/avatar";
import { getRaceImage } from "../../utils/raceSchedule";

/* Team page classes are prefixed so they cannot collide with app-wide styles. */
export const c = (...names) => names.filter(Boolean).join(" ").split(/\s+/).map((name) => `tm-${name}`).join(" ");

export const MAX_RANK = 18; // a race holds at most 18 runners
export const fmt = (value) => Number(value || 0).toLocaleString();
export const signed = (value) => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : "0");

export const avatarUrl = (url) => toAbsoluteBotUrl(url) || DEFAULT_AVATAR_URL;
export const onAvatarError = (event) => {
  event.currentTarget.onerror = null;
  event.currentTarget.src = DEFAULT_AVATAR_URL;
};

export const raceImage = (race) => getRaceImage({ id: race.stage_key, name: race.stage_name });
export const raceGrade = (race) => ({ GI: "G1", GII: "G2", GIII: "G3" })[(race.stage_name?.match(/\((GI{1,3})\)/) || [])[1]] || "";
export const raceTitle = (race) => String(race.stage_name || "-").replace(/\s*\(GI{1,3}\)$/, "");
const title = (value) => String(value || "").replace(/^./, (letter) => letter.toUpperCase());
export const raceCourse = (race) => [title(race.track), title(race.distance)].filter(Boolean).join(" · ") || "-";
export const raceDate = (race) => String(race.finished_at || "").slice(0, 10);
export const typeLabel = (race) => (race.record_type === "official" ? "ทางการ" : "ซ้อม");
