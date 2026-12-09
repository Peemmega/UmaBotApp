/* Practice race engine for the training course's final lesson.
   Pure and dependency-free (rules and the random source are passed in) so it can be run headless in tests.

   Ported from the Discord bot (UmaDnDBot):
   - dice rules:      utils/race/race_dice.py   (roll_by_rule, get_dice_rule, pack colour)
   - lanes / Blocked: utils/race/race_lane.py   (calculate_lane_block_penalty, has_drafting_bonus)
   - stamina:         utils/race/stamina_rules.py, utils/game_config.py (Fatigue = 70% off)
   - path effects:    utils/race/race_tracks.py (get_path_effect)
   - acceleration:    utils/game/progression.py (ACCELERATION_BASE 0.6, Power x2, style scale)
   - rivals / track:  utils/mob/mob_presets.py (8 rookie_* mobs), utils/race/presets/special.py ("PreRace" 1,600 m path)

   Skills are the bot's real common-rarity skills (utils/skill/presets, trigger rules from utils/game/manager.py check_skill_trigger).
   Simplifications (shown to the learner in the UI): aptitudes are all the lowest rank (G, no bonus), no weather, rivals fire their equipped skills
   whenever they can trigger and use their own Zone once on a fixed turn (not the bot's mob AI), and they only switch to a
   cheaper lane when tired. Skills that need target distance, rival debuffs, self stamina loss or lane resolution are left out. */

import { PRACTICE_SKILLS } from "../data/practiceSkills.js";

export { PRACTICE_SKILLS };

export const PRACTICE_TRACK = {
  id: "PreRace",
  name: "Pre-Race",
  surface: "Turf",
  distanceM: 1600,
  distanceType: "Mile",
  path: [1, 3, 1, 2, 1, 4, 1, 1], // utils/race/presets/special.py CUSTOM_DEBUT
};

export const PRACTICE_STAT_POOL = 12; // 1 base each + 12 points = 17 total (rookies have 16-19 and also fire 4 real skills each)
export const PRACTICE_STYLES = ["Front", "Pace", "Late", "End"];

/* The eight rookie mobs the bot adds to Debut / Pre-Race (utils/mob/mob_presets.py): real stats, equipped skills and Zone builds.
   Skills the practice engine cannot reproduce (vel_014, vel_031) are skipped for the mobs. */
export const PRACTICE_MOBS = [
  { key: "rookie_front", name: "Faster than Ray", style: "Front", stats: { speed: 6, stamina: 3, power: 4, gut: 1, wit: 2 }, skills: ["vel_048", "vel_023", "vel_032", "rec_011"], zoneTurn: 3,
    zone: { flat: 3, add_dkh: 0, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 2, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_pace", name: "Sarasate Opera", style: "Pace", stats: { speed: 4, stamina: 3, power: 4, gut: 3, wit: 3 }, skills: ["vel_016", "vel_023", "acc_017", "rec_011"], zoneTurn: 5,
    zone: { flat: 0, add_dkh: 3, cap_floor: 2, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_late", name: "Hexa Canyon", style: "Late", stats: { speed: 4, stamina: 4, power: 4, gut: 2, wit: 3 }, skills: ["acc_018", "vel_024", "vel_016", "vel_031"], zoneTurn: 6,
    zone: { flat: 2, add_dkh: 3, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_end", name: "Sunfish Ray", style: "End", stats: { speed: 5, stamina: 3, power: 4, gut: 1, wit: 3 }, skills: ["rec_014", "vel_016", "vel_029", "acc_012"], zoneTurn: 7,
    zone: { flat: 0, add_dkh: 3, cap_floor: 2, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_alt_front", name: "Apple Cider", style: "Front", stats: { speed: 5, stamina: 4, power: 5, gut: 1, wit: 2 }, skills: ["acc_013", "vel_032", "vel_048", "vel_023"], zoneTurn: 3,
    zone: { flat: 2, add_dkh: 0, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 1, race_speed: 2, reduce_block_penalty: 0 } },
  { key: "rookie_alt_pace", name: "Shindo Runrun", style: "Pace", stats: { speed: 5, stamina: 4, power: 5, gut: 2, wit: 1 }, skills: ["vel_024", "vel_047", "vel_014", "vel_016"], zoneTurn: 5,
    zone: { flat: 2, add_dkh: 3, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_alt_late", name: "Dominant Power", style: "Late", stats: { speed: 3, stamina: 4, power: 6, gut: 1, wit: 3 }, skills: ["acc_018", "vel_024", "vel_016", "vel_036"], zoneTurn: 6,
    zone: { flat: 0, add_dkh: 3, cap_floor: 2, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
  { key: "rookie_alt_end", name: "Waltz of Shadow", style: "End", stats: { speed: 4, stamina: 4, power: 6, gut: 1, wit: 2 }, skills: ["acc_021", "vel_029", "vel_023", "vel_016"], zoneTurn: 7,
    zone: { flat: 0, add_dkh: 3, cap_floor: 2, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 } },
];

const SKILL_BY_ID = Object.fromEntries(PRACTICE_SKILLS.map((skill) => [skill.id, skill]));
export const skillsForStyle = (style) => PRACTICE_SKILLS.filter((skill) => !skill.trigger.style || skill.trigger.style === style);
export const describeTriggerKeys = (skill) => Object.keys(skill.trigger);

const LANE_COUNT = 6;
const APTITUDE_RANK = "G"; // every aptitude at the lowest rank (x1.0, no bonus)
const ACCELERATION_BASE = 0.6;
const ACCELERATION_POWER_FACTOR = 2;
const SPEED_START_BONUS_PER_POINT = 0.5;
const GUT_BLOCKED_BONUS_PER_GUT = 3;
const GUT_BLOCKED_MAX_COUNT = 2;
const GUT_PACK_LANE_REDUCTION_PERCENT = 2;
const FATIGUE_PENALTY_PERCENT = 70;
const RUSH_STAMINA_PERCENT = 0.05;
const REROLLS_PER_TYPE = 2;
const WIT_REQUIREMENT_PER_WIT = 25;
const WIT_GAIN_BASE = 10;
const WIT_GAIN_PER_WIT = 2;
const MANA_BASE = 100;
const MANA_PER_WIT = 10;
const MAX_STAMINA_BASE = 8;
const STAMINA_UNIT = 100;
const SUM = (list) => list.reduce((total, value) => total + value, 0);

/* ---------- random ---------- */
export function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

/* ---------- helpers ---------- */
export const maxStaminaOf = (stamina) => (MAX_STAMINA_BASE + stamina) * STAMINA_UNIT;
export const phaseOf = (turn, maxTurn) => Math.min(4, Math.max(1, Math.ceil(turn / (maxTurn / 4))));
export const manaStart = (wit) => MANA_BASE + MANA_PER_WIT * wit;

function modifiers(rules) {
  const modifier = rules.aptitudeModifier[APTITUDE_RANK];
  return { track: modifier, distance: modifier, style: modifier, distancePercent: Math.round((modifier - 1) * 100) };
}

export const witRequirement = (rules, wit) => Math.round(wit * WIT_REQUIREMENT_PER_WIT * modifiers(rules).style);
export const manaRegen = (rules, wit) => Math.round((WIT_GAIN_BASE + WIT_GAIN_PER_WIT * wit) * modifiers(rules).style);

function makeRunner(rules, { id, name, style, stats, lane, isYou, skills = [], zone = null, avatarKey = null }) {
  const maxStamina = maxStaminaOf(stats.stamina);
  return {
    id, name, style, stats: { ...stats }, isYou, avatarKey,
    score: 0, lane, pendingLane: null,
    maxStamina, stamina: maxStamina, turnStaminaBefore: maxStamina,
    mana: manaStart(stats.wit),
    speed: rules.maxSpeedPhase[style].start + SPEED_START_BONUS_PER_POINT * stats.speed,
    capBonus: 0, uphillApplied: false,
    skills: skills.filter((skillId) => SKILL_BY_ID[skillId]).map((skillId) => ({ id: skillId, cooldown: 0 })),
    skillUseCount: 0, raceVelocityBonus: 0,
    zone: zone ? { ...zone } : null, zoneUsed: false, rushUsed: false, delayUsed: false,
    rerollLeft: REROLLS_PER_TYPE, witRerollLeft: REROLLS_PER_TYPE,
    buff: emptyBuff(), result: null,
  };
}
const emptyBuff = () => ({ flat: 0, addD: 0, addKh: 0, cap: 0, floor: 0, blockLevels: 0 });

/* ---------- race set-up ---------- */
export function createRace({ rules, rng, you }) {
  // Entry order is shuffled at start; the default lane comes from the entry number (race_lane.get_default_lane).
  const entrants = [
    { id: "you", name: "คุณ", style: you.style, stats: you.stats, isYou: true, skills: you.skills, zone: you.zone },
    ...PRACTICE_MOBS.map((mob) => ({ id: mob.key, name: mob.name, style: mob.style, stats: mob.stats, isYou: false, avatarKey: mob.key, zone: mob.zone, zoneTurn: mob.zoneTurn, skills: mob.skills })),
  ];
  for (let i = entrants.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [entrants[i], entrants[j]] = [entrants[j], entrants[i]];
  }
  const runners = entrants.map((entrant, index) => ({
    ...makeRunner(rules, { ...entrant, lane: Math.min(LANE_COUNT, Math.floor(index / 2) + 1) }),
    zoneTurn: entrant.zoneTurn,
    entry: index + 1,
  }));
  const state = { rules, track: PRACTICE_TRACK, maxTurn: PRACTICE_TRACK.path.length, turn: 1, runners, finished: false, history: [], phase: 1, ran: false };
  beginTurn(state);
  return state;
}

export const youOf = (state) => state.runners.find((runner) => runner.isYou);
const pathTypeOf = (state) => state.track.path[state.turn - 1];

function packColor(state, runner) {
  const { packRange, packLaneTolerance } = state.rules;
  const near = state.runners.some((other) => other.id !== runner.id
    && Math.abs(other.snapScore - runner.snapScore) <= packRange && Math.abs(other.snapLane - runner.snapLane) <= packLaneTolerance);
  return near ? "Gold" : "White";
}

export function beginTurn(state) {
  state.phase = phaseOf(state.turn, state.maxTurn);
  state.ran = false;
  state.runners.forEach((runner) => {
    runner.snapScore = runner.score;
    runner.snapLane = runner.lane;
    runner.turnStaminaBefore = runner.stamina;
    runner.result = null;
    runner.buff = emptyBuff();
    runner.delayUsed = false;
    runner.uphillApplied = false;
  });
  state.runners.forEach((runner) => { runner.color = packColor(state, runner); });
}

/* ---------- speed ---------- */
function accelerate(state, runner, multiple = 1) {
  const { rules, phase } = state;
  const mod = modifiers(rules);
  const scale = rules.accelerationScale[runner.style][phase - 1];
  const speedRule = rules.maxSpeedPhase[runner.style];
  const capBase = phase >= 3 ? speedRule.late : speedRule.mid;
  const cap = capBase + Math.round(runner.stats.speed * mod.distance) + runner.capBonus;
  const increase = (ACCELERATION_BASE + scale * runner.stats.power * ACCELERATION_POWER_FACTOR) * multiple * mod.track;
  runner.speed = Math.min(cap, runner.speed + increase);
}

/* ---------- effects (Zone and practice skills share these) ---------- */
function applyEffect(state, runner, effect) {
  const { type, value } = effect;
  if (type === "flat") runner.buff.flat += value;
  else if (type === "add_dkh") { runner.buff.addD += value; runner.buff.addKh += value; }
  else if (type === "cap_floor") { runner.buff.cap += value; runner.buff.floor += value; }
  else if (type === "self_heal_stamina") {
    const amount = Math.max(1, Math.round(runner.maxStamina * 0.1 * value));
    runner.stamina = Math.min(runner.maxStamina, runner.stamina + amount);
  } else if (type === "modify_current_speed") accelerate(state, runner, value);
  else if (type === "race_speed") runner.capBonus += value;
  else if (type === "reduce_block_penalty") runner.buff.blockLevels += value;
}

export function canUseZone(state) {
  const you = youOf(state);
  return !state.finished && !state.ran && !you.zoneUsed && Object.values(you.zone || {}).some((value) => value > 0);
}

function applyZone(state, runner) {
  const { zoneValue } = state.rules;
  const z = runner.zone;
  if (z.flat) applyEffect(state, runner, { type: "flat", value: z.flat * zoneValue.flat });
  if (z.add_dkh) applyEffect(state, runner, { type: "add_dkh", value: z.add_dkh * zoneValue.add_dkh });
  if (z.cap_floor) applyEffect(state, runner, { type: "cap_floor", value: z.cap_floor * zoneValue.cap_floor });
  if (z.reduce_block_penalty) applyEffect(state, runner, { type: "reduce_block_penalty", value: z.reduce_block_penalty });
  if (z.race_speed) applyEffect(state, runner, { type: "race_speed", value: z.race_speed * zoneValue.race_speed });
  if (z.self_heal_stamina) applyEffect(state, runner, { type: "self_heal_stamina", value: z.self_heal_stamina });
  if (z.modify_current_speed) applyEffect(state, runner, { type: "modify_current_speed", value: z.modify_current_speed });
  runner.zoneUsed = true;
}

export function activateZone(state) {
  if (!canUseZone(state)) return false;
  applyZone(state, youOf(state));
  return true;
}

/* ---------- skills (real trigger rules, ported from check_skill_trigger) ---------- */
function positionGroups(state, runner) {
  const ranked = [...state.runners].sort((left, right) => right.snapScore - left.snapScore);
  const total = ranked.length;
  if (total <= 1) return new Set(["front"]);
  const rank = ranked.findIndex((other) => other.id === runner.id) + 1;
  const ratio = rank / total;
  const groups = new Set();
  if (ratio <= 0.55) groups.add("front");
  if (ratio >= 0.25 && ratio <= 0.8) groups.add("middle");
  if (ratio >= 0.45) groups.add("back");
  return groups;
}

const lastCornerTurn = (path) => path.reduce((found, type, index) => (type === 2 ? index + 1 : found), -1);

function isFrontBlocked(state, runner) {
  return state.runners.some((other) => other.id !== runner.id && other.snapLane === runner.snapLane
    && other.snapScore > runner.snapScore && runner.snapScore + 20 >= other.snapScore);
}

function nearbyCount(state, runner) {
  const { packRange, packLaneTolerance } = state.rules;
  return state.runners.filter((other) => other.id !== runner.id
    && Math.abs(other.snapScore - runner.snapScore) <= packRange && Math.abs(other.snapLane - runner.snapLane) <= packLaneTolerance).length;
}

export function triggerCheck(state, runner, skill) {
  const t = skill.trigger;
  const phase = state.phase;
  if (t.path_type !== undefined && t.path_type !== pathTypeOf(state)) return { ok: false, reason: "เงื่อนไขเส้นทางไม่ตรง" };
  if (t.style !== undefined && t.style !== runner.style) return { ok: false, reason: "แผนวิ่งไม่ตรงเงื่อนไข" };
  if (t.phase_min !== undefined && phase < t.phase_min) return { ok: false, reason: `ต้องใช้ตั้งแต่ Phase ${t.phase_min}` };
  if (t.phase_max !== undefined && phase > t.phase_max) return { ok: false, reason: `ใช้ได้ไม่เกิน Phase ${t.phase_max}` };
  if (t.skill_use_count_min !== undefined && runner.skillUseCount < t.skill_use_count_min) return { ok: false, reason: `ต้องใช้สกิลแล้วอย่างน้อย ${t.skill_use_count_min} ครั้ง` };
  if (t.used_rush !== undefined && runner.rushUsed !== t.used_rush) return { ok: false, reason: t.used_rush ? "ต้องใช้ Rush ก่อน" : "ต้องยังไม่เคยใช้ Rush" };
  if (t.lastspurt !== undefined && (phase === 4) !== t.lastspurt) return { ok: false, reason: "ยังไม่เข้า Last Spurt (Phase 4)" };
  if (t.last_corner !== undefined && (state.turn === lastCornerTurn(state.track.path)) !== t.last_corner) return { ok: false, reason: "ยังไม่ใช่โค้งสุดท้าย" };
  const groups = positionGroups(state, runner);
  if (t.position_group !== undefined && !groups.has(t.position_group)) return { ok: false, reason: `ตำแหน่งกลุ่มไม่ตรงเงื่อนไข (${t.position_group})` };
  if (t.not_front === true && groups.has("front")) return { ok: false, reason: "ต้องไม่อยู่ในกลุ่มนำ" };
  if (t.distance_type !== undefined && t.distance_type.toLowerCase() !== state.track.distanceType.toLowerCase()) return { ok: false, reason: "ประเภทระยะไม่ตรงเงื่อนไข" };
  if (t.front_blocked !== undefined && isFrontBlocked(state, runner) !== t.front_blocked) return { ok: false, reason: "ต้องมีคู่แข่งอยู่ด้านหน้าในเลนเดียวกัน ห่างไม่เกิน 20 คะแนน" };
  if (t.nearby_uma_count !== undefined && nearbyCount(state, runner) < t.nearby_uma_count) return { ok: false, reason: `ต้องมีคนในระยะทองอย่างน้อย ${t.nearby_uma_count} คน` };
  return { ok: true };
}

function applySkillEffect(state, runner, effect) {
  const c = effect.condition;
  if (c && ((c.phase_min !== undefined && state.phase < c.phase_min) || (c.phase_max !== undefined && state.phase > c.phase_max))) return;
  const { type, value } = effect;
  if (type === "modify_current_speed") accelerate(state, runner, value);
  else if (type === "add_race_velocity_bonus") runner.raceVelocityBonus += value;
  else if (type === "modify_velocity") runner.buff.flat += value;
  else if (type === "cap_floor") { runner.buff.cap += value; runner.buff.floor += value; }
  else if (type === "add_dkh") { runner.buff.addD += value; runner.buff.addKh += value; }
  else if (type === "recover_stamina") runner.stamina = Math.min(runner.maxStamina, runner.stamina + Math.max(1, Math.round(runner.maxStamina * 0.1 * value)));
  else if (type === "reduce_block_penalty") runner.buff.blockLevels += Math.max(0, Math.trunc(value));
  else if (type === "modify_speed_cap") runner.capBonus += value;
}

function runnerSkillCheck(state, runner, skillId) {
  const slot = runner.skills.find((item) => item.id === skillId);
  const skill = SKILL_BY_ID[skillId];
  if (!slot || !skill) return { ok: false, reason: "ไม่พบสกิล" };
  if (state.finished || state.ran) return { ok: false, reason: "ใช้สกิลได้ก่อน Run เท่านั้น" };
  if (slot.cooldown > 0) return { ok: false, reason: `ยังอยู่ใน Cooldown (${slot.cooldown})` };
  const trigger = triggerCheck(state, runner, skill);
  if (!trigger.ok) return trigger;
  if (runner.mana < skill.cost) return { ok: false, reason: "Mana ไม่พอ" };
  return { ok: true, skill, slot };
}

export function skillCheck(state, skillId) {
  return runnerSkillCheck(state, youOf(state), skillId);
}

function fireSkill(state, runner, check) {
  runner.mana -= check.skill.cost;
  check.slot.cooldown = check.skill.cooldown;
  check.skill.effects.forEach((effect) => applySkillEffect(state, runner, effect));
  runner.skillUseCount += 1;
}

export function activateSkill(state, skillId) {
  const check = skillCheck(state, skillId);
  if (!check.ok) return check;
  fireSkill(state, youOf(state), check);
  return { ok: true };
}

/* ---------- rolling ---------- */
function pathEffect(runner, pathType) {
  const effect = { staminaMultiplier: 1, powerMultiplier: 1, reduceDice: 0, extraMax: 0, extraFloor: 0 };
  const wit = runner.stats.wit;
  if (pathType === 2) { effect.reduceDice = 5; effect.extraMax = wit; effect.extraFloor = wit; }
  else if (pathType === 3) {
    effect.staminaMultiplier = 2;
    effect.powerMultiplier = 3;
    if (!runner.uphillApplied) { runner.uphillApplied = true; runner.speed *= 0.95; }
  } else if (pathType === 4) {
    const bonus = Math.trunc(wit * 1.5);
    effect.staminaMultiplier = 0;
    effect.extraMax = bonus;
    effect.extraFloor = bonus;
  }
  return effect;
}

function rollDice(state, runner, effect, rng) {
  const { rules, phase } = state;
  const rule = rules.dicePreset[runner.style][runner.color][phase];
  const b = runner.buff;
  const diceCount = rule.d + b.addD;
  let max = Math.floor(runner.speed) + b.cap + effect.extraMax - effect.reduceDice;
  const min = Math.floor(max * 0.25) + effect.extraFloor + b.floor;
  max = Math.max(max, min);
  const rolls = Array.from({ length: diceCount }, () => randInt(rng, min, max));
  const keep = rule.kh === undefined ? null : Math.min(diceCount, rule.kh + b.addKh);
  const selected = keep === null ? [...rolls] : [...rolls].sort((a, c) => c - a).slice(0, keep);
  const baseTotal = SUM(selected);
  const speedBonus = runner.stats.speed * 2;
  const powerBonus = Math.trunc(runner.stats.power * effect.powerMultiplier);
  const staminaBonus = runner.stats.stamina;
  const gutBonus = phase >= 3 ? runner.stats.gut : 0;
  const subtotal = baseTotal + powerBonus + gutBonus + b.flat + speedBonus + staminaBonus;
  const distanceBonus = Math.round(subtotal * (modifiers(rules).distancePercent / 100));
  return {
    rule, rolls, selected, baseTotal, min, max,
    total: subtotal + distanceBonus,
    parts: { speedBonus, powerBonus, staminaBonus, gutBonus, flat: b.flat, distanceBonus },
  };
}

function lanePenalties(state, runner, dice, effect) {
  const { rules, phase } = state;
  const preTotal = dice.total + runner.raceVelocityBonus; // race_velocity_bonus is added before Blocked/Fatigue
  const tolerance = rules.packLaneTolerance;
  let blockedCount = 0;
  state.runners.forEach((other) => {
    if (other.id === runner.id || other.snapLane !== runner.snapLane) return;
    if (other.snapScore <= runner.snapScore) return;
    if (runner.snapScore + preTotal >= other.snapScore) blockedCount += 1;
  });
  const raw = blockedCount * rules.blockStep;
  const powerFloor = Math.min(raw, rules.blockPowerFloor);
  const adjusted = Math.max(powerFloor, raw - runner.stats.power / 100);
  const reduced = Math.max(0, adjusted - runner.buff.blockLevels * 0.1);
  const penalty = Math.min(rules.blockCap, reduced);
  let finalTotal = Math.round(preTotal * (1 - penalty));
  let gutExtra = 0;
  if (phase >= 3) {
    gutExtra = Math.min(blockedCount, GUT_BLOCKED_MAX_COUNT) * GUT_BLOCKED_BONUS_PER_GUT * runner.stats.gut;
    finalTotal += gutExtra;
  }
  const drafting = state.runners.some((other) => other.id !== runner.id && other.snapLane === runner.snapLane
    && other.snapScore > runner.snapScore && Math.abs(other.snapScore - runner.snapScore) <= rules.packRange
    && Math.abs(other.snapLane - runner.snapLane) <= tolerance);
  const gutReduction = runner.color === "Gold" && phase >= 3 ? GUT_PACK_LANE_REDUCTION_PERCENT * runner.stats.gut : 0;
  const laneBase = state.turn === 1 ? rules.laneCosts[2] : rules.laneCosts[runner.snapLane];
  let drain = Math.round(laneBase * effect.staminaMultiplier);
  if (gutReduction > 0) drain = Math.round(drain * (1 - Math.min(100, gutReduction) / 100));
  if (drafting) drain = Math.round(drain * rules.draftFactor);
  const fatigue = drain > 0 && runner.turnStaminaBefore < drain;
  if (fatigue) finalTotal = Math.round(finalTotal * ((100 - FATIGUE_PENALTY_PERCENT) / 100));
  return { blockedCount, penalty, drafting, drain, fatigue, gutExtra, preTotal, total: finalTotal };
}

function resolveRoll(state, runner, rng, minimumTotal = null) {
  const effect = pathEffect(runner, pathTypeOf(state));
  let dice = null;
  const attempts = minimumTotal === null ? 1 : 100;
  for (let i = 0; i < attempts; i += 1) {
    const candidate = rollDice(state, runner, effect, rng);
    if (dice === null || candidate.total > dice.total) dice = candidate;
    if (minimumTotal === null || candidate.total > minimumTotal) { dice = candidate; break; }
  }
  const lane = lanePenalties(state, runner, dice, effect);
  let { total } = lane;
  let guarantee = 0;
  if (minimumTotal !== null && total <= minimumTotal) { guarantee = minimumTotal + 1 - total; total += guarantee; }
  return {
    phase: state.phase, pathType: pathTypeOf(state), color: runner.color, rule: dice.rule, speed: runner.speed,
    rolls: dice.rolls, selected: dice.selected, baseTotal: dice.baseTotal, diceMin: dice.min, diceMax: dice.max, parts: dice.parts,
    blockedCount: lane.blockedCount, penalty: lane.penalty, drafting: lane.drafting, drain: lane.drain, fatigue: lane.fatigue,
    gutExtra: lane.gutExtra, guarantee, total,
  };
}

function applyRoll(runner, result) {
  runner.result = result;
  runner.score = runner.snapScore + result.total;
  runner.stamina = Math.max(0, runner.turnStaminaBefore - result.drain);
}

export function runTurn(state, rng) {
  if (state.ran || state.finished) return false;
  // Rivals trigger their rookie Zone once, on a fixed turn, before they roll.
  state.runners.forEach((runner) => {
    if (!runner.isYou && runner.zone && !runner.zoneUsed && state.turn >= runner.zoneTurn) applyZone(state, runner);
  });
  // Rivals also fire any of their equipped skills that can trigger (a simple stand-in for the bot's mob AI).
  state.runners.forEach((runner) => {
    if (runner.isYou) return;
    runner.skills.forEach((slot) => {
      const check = runnerSkillCheck(state, runner, slot.id);
      if (check.ok) fireSkill(state, runner, check);
    });
  });
  state.runners.forEach((runner) => applyRoll(runner, resolveRoll(state, runner, rng)));
  state.ran = true;
  return true;
}

export function canReroll(state) {
  const you = youOf(state);
  return state.ran && !state.finished && you.rerollLeft > 0;
}

export function canWitReroll(state) {
  const you = youOf(state);
  return state.ran && !state.finished && you.witRerollLeft > 0 && you.result.baseTotal < witRequirement(state.rules, you.stats.wit);
}

export function reroll(state, rng, kind) {
  const you = youOf(state);
  if (kind === "wit") {
    if (!canWitReroll(state)) return false;
    you.witRerollLeft -= 1;
    applyRoll(you, resolveRoll(state, you, rng, you.result.total));
    return true;
  }
  if (!canReroll(state)) return false;
  you.rerollLeft -= 1;
  applyRoll(you, resolveRoll(state, you, rng));
  return true;
}

/* ---------- turn summary actions ---------- */
export function rushCost(runner) { return Math.max(1, Math.round(runner.maxStamina * RUSH_STAMINA_PERCENT)); }
export const rushGain = (runner) => Math.max(1, Math.round(runner.speed));

export function canRush(state) {
  const you = youOf(state);
  return state.ran && !state.finished && !you.rushUsed;
}

export function rush(state) {
  if (!canRush(state)) return null;
  const you = youOf(state);
  const gain = rushGain(you);
  you.score += gain;
  you.stamina = Math.max(0, you.stamina - rushCost(you));
  you.rushUsed = true;
  return { gain };
}

export function delayTarget(state) {
  const you = youOf(state);
  if (!state.ran || state.finished || you.delayUsed) return null;
  const { packRange, packLaneTolerance } = state.rules;
  const target = state.runners
    .filter((other) => other.id !== you.id && other.score < you.score && Math.abs(other.lane - you.lane) <= packLaneTolerance
      && you.score - other.score > packRange && you.score - other.score <= packRange + 20)
    .sort((left, right) => right.score - left.score)[0];
  return target ? { target, moveBack: you.score - target.score - packRange } : null;
}

export function delay(state) {
  const found = delayTarget(state);
  if (!found) return null;
  const you = youOf(state);
  you.score -= found.moveBack;
  you.delayUsed = true;
  return { moveBack: found.moveBack, target: found.target };
}

export function setLane(state, lane) {
  const you = youOf(state);
  if (state.finished || lane < 1 || lane > LANE_COUNT) return false;
  you.pendingLane = lane === you.lane ? null : lane;
  return true;
}

/* ---------- advance ---------- */
export function confirmTurn(state) {
  if (!state.ran || state.finished) return false;
  const you = youOf(state);
  state.runners.forEach((runner) => {
    runner.skills.forEach((slot) => { slot.cooldown = Math.max(0, slot.cooldown - 1); });
    runner.raceVelocityBonus = Math.max(0, runner.raceVelocityBonus - 1); // "ลดลง 1 ต่อเทิร์น"
  });
  state.history.push({
    turn: state.turn, phase: state.phase, pathType: pathTypeOf(state), lane: you.lane, color: you.color,
    total: you.result.total, blockedCount: you.result.blockedCount, fatigue: you.result.fatigue,
    drafting: you.result.drafting, guarantee: you.result.guarantee,
    score: you.score,
  });
  if (state.turn >= state.maxTurn) { state.finished = true; return true; }

  state.runners.forEach((runner) => {
    if (!runner.isYou) {
      const tired = runner.stamina / runner.maxStamina < 0.4;
      runner.pendingLane = tired && runner.lane > 1 ? runner.lane - 1 : null;
    }
    if (runner.pendingLane !== null) { runner.lane = runner.pendingLane; runner.pendingLane = null; }
  });
  state.turn += 1;
  state.phase = phaseOf(state.turn, state.maxTurn);
  state.runners.forEach((runner) => {
    runner.mana += manaRegen(state.rules, runner.stats.wit);
    accelerate(state, runner, 1);
  });
  beginTurn(state);
  return true;
}

export function ranking(state) {
  return [...state.runners].sort((left, right) => right.score - left.score || left.id.localeCompare(right.id))
    .map((runner, index) => ({ rank: index + 1, id: runner.id, name: runner.name, style: runner.style, score: runner.score, isYou: runner.isYou, avatarKey: runner.avatarKey }));
}

/* ---------- single-turn scenario (used by the skill + Zone combo lab) ---------- */
// A frozen mid-race moment: you are 3rd of 9 (front group) in lane 3 with a rival 12 behind in the same lane (In Pack),
// current speed at its cap, and a chosen turn/phase. Nothing advances; the lab rolls the same turn with different buffs.
export function createScenario({ rules, rng, style, turn, stats, skills, zone, mana }) {
  const state = createRace({ rules, rng, you: { style, stats, skills, zone } });
  state.turn = turn;
  state.phase = phaseOf(turn, state.maxTurn);
  const you = youOf(state);
  const others = state.runners.filter((runner) => !runner.isYou);
  const layout = [[470, 5], [430, 1], [388, 3], [300, 2], [280, 4], [250, 1], [200, 5], [150, 2]];
  you.score = 400;
  you.lane = 3;
  others.forEach((runner, index) => { runner.score = layout[index][0]; runner.lane = layout[index][1]; });
  you.mana = mana;
  accelerate(state, you, 100); // reach the speed cap for this phase
  beginTurn(state);
  return state;
}

// Roll the player's current turn without applying it to the score (buffs stay in place), so it can be repeated.
export function previewRoll(state, rng) {
  return resolveRoll(state, youOf(state), rng);
}

export function averageRoll(state, rng, count) {
  let total = 0;
  for (let i = 0; i < count; i += 1) total += previewRoll(state, rng).total;
  return total / count;
}

/* ---------- speed profile (used by the "current speed and acceleration" lesson) ---------- */
// Per-turn current speed exactly as the engine plays it: start speed, +acceleration at each turn start (capped),
// then x0.95 on an uphill turn. Returns what the dice use on that turn.
export function speedProfile({ rules, style, stats, path = PRACTICE_TRACK.path }) {
  const mod = modifiers(rules);
  const maxTurn = path.length;
  const rule = rules.maxSpeedPhase[style];
  let speed = rule.start + SPEED_START_BONUS_PER_POINT * stats.speed;
  return path.map((pathType, index) => {
    const turn = index + 1;
    const phase = phaseOf(turn, maxTurn);
    const scale = rules.accelerationScale[style][phase - 1];
    const cap = (phase >= 3 ? rule.late : rule.mid) + Math.round(stats.speed * mod.distance);
    const accel = (ACCELERATION_BASE + scale * stats.power * ACCELERATION_POWER_FACTOR) * mod.track;
    if (turn > 1) speed = Math.min(cap, speed + accel);
    if (pathType === 3) speed *= 0.95;
    const diceMax = Math.floor(speed);
    return { turn, phase, pathType, accel: turn > 1 ? accel : 0, cap, speed, diceMax, diceMin: Math.floor(diceMax * 0.25), capped: speed >= cap - 1e-9 };
  });
}
