import assert from "node:assert/strict";
import test from "node:test";
import { describeCourse, getCourseWeather } from "../src/utils/raceCourseInfo.js";

test("a course reads like a racecard, also from the older API shape", () => {
  const old = describeCourse({
    id: "ArimaKinen", name: "Arima Kinen (GI)", track: "turf", venue: "Nakayama", distance: "long", turn: 16,
    course: { distance_m: 2500, direction: "right" },
  });
  assert.equal(old.title, "Arima Kinen");
  assert.equal(old.grade, "G1");
  assert.equal(old.metres, 2500);
  assert.equal(old.distanceClass, "Long");
  assert.equal(old.surface.label, "Turf");
  assert.equal(old.direction.label, "วนขวา");
  assert.deepEqual(old.when, []);
  assert.equal(old.timeOfDay, null);
  assert.equal(old.fansRequired, null);
});

test("missing or generated data stays empty instead of being invented", () => {
  const debut = describeCourse({ id: "Debut", name: "Debut", track: "Turf", venue: "Special", description: "รายการ Debut ที่สนาม Special", month: null });
  assert.equal(debut.venue, "");
  assert.equal(debut.story, "");
  assert.equal(debut.metres, null);
  assert.equal(debut.direction, null);
  assert.deepEqual(debut.when, []);
});

test("weather odds are sorted, add up to 100 and fall back to plain names", () => {
  const june = getCourseWeather({ weather_weights: { sunny: 1, rainy: 6, warm: 4 } });
  assert.deepEqual(june.map(({ key, percent }) => [key, percent]), [["rainy", 55], ["warm", 36], ["sunny", 9]]);
  assert.deepEqual(getCourseWeather({ possible_weather: ["warm", "snowy", "fog"] }).map(({ key, percent }) => [key, percent]), [["warm", null], ["snowy", null]]);
  assert.deepEqual(getCourseWeather({}), []);
});
