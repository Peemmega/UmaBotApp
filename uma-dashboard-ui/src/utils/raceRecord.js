import { Cloud, CloudRain, CloudSun, Sun, CloudSnow } from "lucide-react";

export const RACE_WEATHER = {
  sunny: { Icon: Sun, label: "แดดจัด" },
  warm: { Icon: CloudSun, label: "อบอุ่น" },
  rainy: { Icon: CloudRain, label: "ฝนตก" },
  snowy: { Icon: CloudSnow, label: "หิมะตก" },
  none: { Icon: Cloud, label: "ไม่มีสภาพอากาศ" },
};

const GRADES = { GI: "G1", GII: "G2", GIII: "G3", OP: "OP", "Pre-OP": "Pre-OP" };
const GRADE_SUFFIX = /\s*\((GI{1,3}|OP|Pre-OP)\)\s*$/;
const SURFACES = { turf: { short: "T", label: "Turf" }, dirt: { short: "D", label: "Dirt" } };

const capitalize = (value) => String(value || "").replace(/^./, (letter) => letter.toUpperCase());

function toNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function getRacePlacement(record) {
  const place = toNumber(record?.final_rank ?? record?.placement ?? record?.rank ?? record?.position ?? record?.place);
  return place > 0 ? place : null;
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

/** Display fields shared by the card and table views of a race history record. */
export function describeRaceRecord(record) {
  // Keep the "(GII)" suffix in rawName: getRaceImage picks the shared grade art from it.
  const rawName = record?.stage_name || record?.race_name || record?.name || record?.stage_key || "รายการแข่ง";
  const surfaceKey = String(record?.track || "").toLowerCase();
  const distance = String(record?.distance || "");
  return {
    rawName,
    title: rawName.replace(GRADE_SUFFIX, "") || rawName,
    grade: GRADES[rawName.match(GRADE_SUFFIX)?.[1]] || null,
    date: formatDate(record?.finished_at || record?.date),
    place: getRacePlacement(record),
    score: toNumber(record?.final_score ?? record?.score),
    turns: toNumber(record?.total_turns) || null,
    surface: SURFACES[surfaceKey] ? { key: surfaceKey, ...SURFACES[surfaceKey] } : null,
    // The API stores a distance class (sprint/mile/medium/long), not metres.
    distance: /^\d+$/.test(distance) ? `${distance}m` : capitalize(distance),
    weather: RACE_WEATHER[record?.weather] ? { key: record.weather, ...RACE_WEATHER[record.weather] } : null,
    style: capitalize(record?.running_style),
    trainer: record?.trainer_name || "",
    official: record?.record_type === "official",
  };
}

export const RACE_VIEWS = ["card", "table"];
const VIEW_STORAGE_KEY = "uma-race-history-view";
// Fallback for when storage is blocked: the choice still lasts for this visit.
let sessionView = "card";

export function loadRaceView() {
  try {
    const stored = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (RACE_VIEWS.includes(stored)) return stored;
  } catch { /* storage unavailable */ }
  return sessionView;
}

export function saveRaceView(view) {
  sessionView = view;
  try {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch { /* storage unavailable */ }
}
