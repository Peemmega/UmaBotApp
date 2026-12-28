import { RACE_WEATHER, describeRaceRecord } from "./raceRecord.js";

const DIRECTIONS = { right: "วนขวา", left: "วนซ้าย", straight: "ทางตรงตลอดสาย" };
const SEASONS = { spring: "ฤดูใบไม้ผลิ", summer: "ฤดูร้อน", autumn: "ฤดูใบไม้ร่วง", winter: "ฤดูหนาว" };
const TIMES_OF_DAY = { day: "กลางวัน", evening: "ช่วงเย็น", night: "ช่วงค่ำ" };
const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
// Groupings the bot uses for Debut and training stages; they are not racecourses.
const NOT_RACECOURSES = new Set(["special", "other"]);

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

/** Whole percentages that always add up to 100 (largest remainder). */
function toPercentages(weights) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const exact = weights.map((weight) => (weight / total) * 100);
  const result = exact.map(Math.floor);
  const missing = 100 - result.reduce((sum, value) => sum + value, 0);
  exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .slice(0, missing)
    .forEach(({ index }) => { result[index] += 1; });
  return result;
}

/** Weather the course can roll, likeliest first. `percent` is null when the API sends no weights. */
export function getCourseWeather(race) {
  const weighted = Object.entries(race?.weather_weights || {})
    .map(([key, weight]) => ({ key, weight: positiveNumber(weight) }))
    .filter(({ key, weight }) => weight && key !== "none" && RACE_WEATHER[key])
    .sort((a, b) => b.weight - a.weight);
  if (weighted.length) {
    const percentages = toPercentages(weighted.map(({ weight }) => weight));
    return weighted.map(({ key }, index) => ({ key, ...RACE_WEATHER[key], percent: percentages[index] }));
  }
  const possible = Array.isArray(race?.possible_weather) ? race.possible_weather : [];
  return possible
    .filter((key) => key !== "none" && RACE_WEATHER[key])
    .map((key) => ({ key, ...RACE_WEATHER[key], percent: null }));
}

/** Display fields for a course from GET /races. Anything the API does not send is null or "". */
export function describeCourse(race) {
  const { title, grade, surface, distance } = describeRaceRecord({
    stage_name: race?.name, stage_key: race?.id, track: race?.track, distance: race?.distance,
  });
  const venue = String(race?.venue || "").trim();
  const story = String(race?.description || "").trim();
  const fansRequired = positiveNumber(race?.fans_required);
  const fansFirst = positiveNumber(race?.fans_reward_first);
  let fansRewards = Object.entries(race?.fans_rewards || {})
    .map(([rank, fans]) => ({ rank: positiveNumber(rank), fans: positiveNumber(fans) }))
    .filter(({ rank, fans }) => rank && fans)
    .sort((a, b) => a.rank - b.rank);
  if (!fansRewards.length && fansFirst) fansRewards = [{ rank: 1, fans: fansFirst }];
  return {
    title,
    grade,
    surface,
    distanceClass: distance,
    venue: NOT_RACECOURSES.has(venue.toLowerCase()) ? "" : venue,
    // Older API versions only send the metres inside `course`.
    metres: positiveNumber(race?.distance_m) ?? positiveNumber(race?.course?.distance_m),
    direction: DIRECTIONS[race?.course?.direction] ? { key: race.course.direction, label: DIRECTIONS[race.course.direction] } : null,
    turns: positiveNumber(race?.turn) ?? (race?.path?.length || null),
    // "รายการ X ที่สนาม Y" is generated text that only repeats the heading.
    story: story.startsWith("รายการ") ? "" : story,
    when: [MONTHS[Number(race?.month) - 1], SEASONS[race?.season]].filter(Boolean),
    timeOfDay: TIMES_OF_DAY[race?.time_of_day] ? { key: race.time_of_day, label: TIMES_OF_DAY[race.time_of_day] } : null,
    fansRequired,
    fansFirst,
    fansRewards,
    maxGates: positiveNumber(race?.max_gates),
  };
}
