import { describeRaceEffect } from "./raceEffects";

/* Readable text for a skill's trigger and effects (used by the practice race and the skill lessons). */
const PATH_NAMES = { 1: "ทางตรง", 2: "ทางโค้ง", 3: "เนินขึ้น", 4: "เนินลง" };
const GROUP_NAMES = { front: "กลุ่มหน้า", middle: "กลุ่มกลาง", back: "กลุ่มหลัง" };
export function triggerText(trigger) {
  const parts = [];
  if (trigger.style) parts.push(`สาย ${trigger.style}`);
  if (trigger.phase_min !== undefined || trigger.phase_max !== undefined) {
    const lo = trigger.phase_min ?? 1;
    const hi = trigger.phase_max ?? 4;
    parts.push(lo === hi ? `Phase ${lo}` : `Phase ${lo}–${hi}`);
  }
  if (trigger.path_type) parts.push(PATH_NAMES[trigger.path_type]);
  if (trigger.position_group) parts.push(`อยู่ใน${GROUP_NAMES[trigger.position_group]}`);
  if (trigger.not_front) parts.push("ไม่อยู่กลุ่มหน้า");
  if (trigger.lastspurt) parts.push("Last Spurt (Phase 4)");
  if (trigger.last_corner) parts.push("โค้งสุดท้าย");
  if (trigger.front_blocked) parts.push("มีคู่แข่งขวางหน้าในเลนเดียวกัน");
  if (trigger.nearby_uma_count) parts.push(`มีคู่แข่งใกล้ ${trigger.nearby_uma_count} คนขึ้นไป`);
  if (trigger.skill_use_count_min) parts.push(`ใช้สกิลมาแล้ว ${trigger.skill_use_count_min} ครั้ง`);
  if (trigger.used_rush === false) parts.push("ยังไม่เคยใช้ Rush");
  if (trigger.distance_type) parts.push(trigger.distance_type);
  return parts.length ? parts.join(" · ") : "ใช้ได้ทุกเมื่อ";
}
export function effectText(skill) {
  return skill.effects.map((effect) => { try { return describeRaceEffect(effect); } catch { return null; } }).filter(Boolean);
}
