import rules from "./systemGuideRules.json";
import statsImage from "../assets/bg/Gameplay_Stats_Skill_Zone.webp";
import stylesImage from "../assets/bg/gameplay_running_style.webp";
import dicePreviewImage from "../assets/image/race_dice_preview.webp";
import fatigueCardImage from "../assets/image/fatigue_roll_card.webp";
import { raceImageMap } from "../utils/raceSchedule";
import { PRACTICE_SKILLS } from "./practiceSkills";
import { checkSkillUse } from "../utils/skillText";
import * as E from "../utils/practiceRace";

/* ------------------------------------------------------------------
   Training course data.
   Every number used in a lab or a quiz comes from systemGuideRules.json
   (a copy of the bot's rules) or from the same formulas the System Guide
   documents, so the lessons cannot drift from the real race system.
------------------------------------------------------------------- */

export const RANKS = ["G", "F", "E", "D", "C", "B", "A", "S"];
export const DISTANCE_LABELS = { sprint: "Sprint", mile: "Mile", medium: "Medium", long: "Long" };
export const TRACK_LABELS = { turf: "Turf", dirt: "Dirt" };
export const PRACTICE_STAT_POOL = 20;

export const PATH_INFO = {
  1: { id: 1, label: "ทางตรง", name: "Straight", multiplier: 1, detail: "ใช้ Stamina ตามฐานของเลน ไม่มีการปรับค่าเต๋าจากเส้นทางเพิ่มเติม" },
  2: { id: 2, label: "ทางโค้ง", name: "Curve", multiplier: 1, detail: "ลดหน้าลูกเต๋าลง 5, ทุก ๆ 1 ค่า Wit จะเพิ่มค่าทั้งค่าสูงสุดและค่าต่ำสุดของหน้าลูกเต๋าในเทิร์นนั้น" },
  3: { id: 3, label: "เนินขึ้น", name: "Uphill", multiplier: 2, detail: "โบนัสคะแนนจาก Power ×3 และลดความเร็วปัจจุบัน 5% หนึ่งครั้ง และใช้ Stamina เพิ่มเป็น 2 เท่า" },
  4: { id: 4, label: "เนินลง", name: "Downhill", multiplier: 0, detail: "เพิ่มค่าทั้งค่าสูงสุดและค่าต่ำสุดของหน้าลูกเต๋าในเทิร์นนั้นตามค่า Wit x1.5 และไม่เสีย Stamina จากเลน" },
};

export const ZONE_FIELDS = [
  { key: "flat", label: "เพิ่มคะแนนรวมในเทิร์น", unit: "", sign: "+", when: "มีผลกับ Run ถัดไป" },
  { key: "add_dkh", label: "เพิ่มลูกเต๋า d / kh", unit: "", sign: "+", when: "เพิ่มลูกเต๋าและจำนวนที่เก็บ" },
  { key: "cap_floor", label: "เพิ่ม Floor / Cap", unit: "", sign: "+", when: "มีผลกับ Run ถัดไป" },
  { key: "self_heal_stamina", label: "ฟื้น Stamina", unit: "%", sign: "+", when: "ฟื้นทันที" },
  { key: "modify_current_speed", label: "เร่งความเร็วปัจจุบัน", unit: " ครั้ง", sign: "", when: "เร่งทันที" },
  { key: "race_speed", label: "เพิ่มเพดานความเร็ว", unit: "", sign: "+", when: "ตลอดการแข่งขัน" },
  { key: "reduce_block_penalty", label: "ลดโทษ Blocked", unit: "%", sign: "−", when: "มีผลกับ Run ถัดไป" },
];

/* ---- formulas shared by labs and quizzes ---- */
export const startingStamina = (stamina) => 800 + 100 * stamina;
export const startingMana = (wit) => 100 + 10 * wit;
export const manaRegen = (wit, styleRank) => Math.round((10 + 2 * wit) * rules.aptitudeModifier[styleRank]);
export const rerollThreshold = (wit, styleRank) => Math.round(25 * wit * rules.aptitudeModifier[styleRank]);
export const aptitudePercent = (rank) => Math.round((rules.aptitudeModifier[rank] - 1) * 100);
export const turnCost = (lane, pathId, turn) => (turn === 1 ? 100 : rules.laneCosts[lane]) * PATH_INFO[pathId].multiplier;
export const phaseOf = (turn, totalTurns) => Math.min(4, Math.ceil(turn / (totalTurns / 4)));
export const routeCost = (race, lane) => race.path.reduce((sum, pathId, index) => sum + turnCost(lane, pathId, index + 1), 0);
export const blockedPenalty = (blockedCount, power) => Math.min(20, Math.max(0, 10 * blockedCount - power));
export const rushStaminaCost = (stamina) => Math.max(1, Math.round(startingStamina(stamina) * 0.05));
export const zoneEffect = (key, levels) => rules.zoneValue[key] * levels;
export const getRace = (id) => rules.raceExamples.find((race) => race.id === id);
export const formatNumber = (value) => Number(value).toLocaleString("en-US");

/* ---- quiz helpers ---- */
// Options keep a fixed order: the correct answer sits at `at` and the wrong
// answers fill the remaining slots in the order given.
function numeric(id, prompt, correct, wrongs, at, explain, format = formatNumber) {
  const labels = [...wrongs.map(format)];
  labels.splice(at, 0, format(correct));
  return { id, prompt, options: labels, answer: at, explain };
}

/* Pick the best skill to use in a situation. Every option is a real skill card; the cards say whether the skill can be
   used (Cooldown, condition, Mana - the order the bot checks) and, for usable ones that are not the best, why. */
function skillPickQuiz(id, situation, skillIds, answerId, whyNot = {}) {
  const skills = skillIds.map((skillId) => PRACTICE_SKILLS.find((skill) => skill.id === skillId));
  const checks = skills.map((skill) => {
    const check = checkSkillUse(skill, situation);
    if (check.ok && skill.id !== answerId) return { ...check, best: false, reason: `ใช้ได้ แต่ไม่ใช่ตัวเลือกที่ดีที่สุด ${whyNot[skill.id] ?? ""}`.trim() };
    return { ...check, best: check.ok };
  });
  const answer = skillIds.indexOf(answerId);
  const explain = skills.map((skill, index) => `${skill.name}: ${checks[index].reason}`).join(" · ");
  return { id, prompt: "ตอนนี้ควรกดใช้สกิลไหน", options: skills.map((skill) => skill.name), answer, explain, skillPick: { situation, skillIds, checks, answer } };
}

/* Same situation panel and skill cards, but the cards are only for reference: the learner answers which PAIR of skills
   (cast together within the Mana budget) scores the most. pairs: [[idA, idB], ...], answer is the index of the best pair. */
function skillPairQuiz(id, situation, skillIds, pairs, answer, notes = {}, explain = "") {
  const skills = skillIds.map((skillId) => PRACTICE_SKILLS.find((skill) => skill.id === skillId));
  const best = pairs[answer];
  const checks = skills.map((skill) => {
    const check = checkSkillUse(skill, situation);
    const inBest = best.includes(skill.id);
    return { ...check, best: check.ok && inBest, reason: check.ok ? (inBest ? `ใช้ได้ (จ่าย Mana ${skill.cost}) และอยู่ในคู่ที่ได้คะแนนมากสุด` : `ใช้ได้ (จ่าย Mana ${skill.cost}) แต่ ${notes[skill.id] ?? "ไม่อยู่ในคู่ที่ดีที่สุด"}`) : check.reason };
  });
  const nameOf = (skillId) => skills.find((skill) => skill.id === skillId).name;
  const options = pairs.map((pair) => `${pair.map(nameOf).join(" + ")} (Mana รวม ${pair.reduce((sum, skillId) => sum + skills.find((skill) => skill.id === skillId).cost, 0)})`);
  return { id, prompt: "จับคู่ 2 สกิลไหนในเทิร์นนี้ได้คะแนนมากที่สุด", options, answer, explain: explain || `คู่ที่ดีที่สุดคือ ${options[answer]}`, skillPick: { situation, skillIds, checks, answer: best, cardsOnly: true } };
}

/* Which Zone build adds the most score in a frozen last turn? The averages come from the same engine as the practice race
   (4,000 rolls each), with the skills already used this turn applied and the current speed fixed to the given value. */
const ZONE_BASE = { flat: 0, add_dkh: 0, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 };
const ZONE_LEVEL_NAMES = { flat: "เพิ่มคะแนนรวมในเทิร์น", add_dkh: "เพิ่มลูกเต๋า d / kh", cap_floor: "เพิ่ม Floor / Cap", self_heal_stamina: "ฟื้น Stamina", modify_current_speed: "เร่งความเร็วปัจจุบัน" };
function zoneAverage({ style, stats, usedSkillIds, speed, zone }) {
  const state = E.createScenario({ rules, rng: E.createRng(1), style, turn: E.PRACTICE_TRACK.path.length, stats, skills: usedSkillIds, zone: { ...ZONE_BASE, ...zone }, mana: 300 });
  usedSkillIds.forEach((skillId) => E.activateSkill(state, skillId));
  E.youOf(state).speed = speed;
  E.activateZone(state);
  return E.averageRoll(state, E.createRng(7), 4000);
}

function zoneBuildQuiz(id, scenario, builds) {
  const averages = builds.map((zone) => zoneAverage({ ...scenario, zone }));
  const label = (zone) => Object.entries(zone).map(([key, level]) => `${ZONE_LEVEL_NAMES[key]} ${level} ระดับ`).join(" + ");
  const options = builds.map(label);
  const best = averages.indexOf(Math.max(...averages));
  const rule = rules.dicePreset[scenario.style].Gold[4];
  const diceText = `${rule.kh === undefined ? `${rule.d}d` : `${rule.d}d kh${rule.kh}`} (In Pack)`;
  const path = E.PRACTICE_TRACK.path;
  const kept = rule.kh ?? rule.d;
  const baseState = E.createScenario({ rules, rng: E.createRng(1), style: scenario.style, turn: path.length, stats: scenario.stats, skills: scenario.usedSkillIds, zone: ZONE_BASE, mana: 300 });
  scenario.usedSkillIds.forEach((skillId) => E.activateSkill(baseState, skillId));
  const skillCap = E.youOf(baseState).buff.cap;
  const dkhLevels = builds[best].add_dkh ?? 0;
  const explain = `จำลองเทิร์นนี้ 4,000 ครั้ง ได้คะแนนรวมเฉลี่ย ${options.map((option, index) => `${String.fromCharCode(65 + index)} = ${Math.round(averages[index])}`).join(" · ")} (ผลสูงสุดคือข้อ ${String.fromCharCode(65 + best)}) เทียบต่อแต้ม Zone 1 แต้ม: เพิ่มคะแนนรวมให้ +${zoneEffect("flat", 1)} ตรง ๆ ส่วน Floor / Cap ให้ +${zoneEffect("cap_floor", 1)} ต่อลูกที่เก็บ ถ้าเก็บแค่ ${kept} ลูกจะได้ +${zoneEffect("cap_floor", 1) * kept} น้อยกว่า แต่เมื่อใส่ d / kh ${dkhLevels} ระดับ จะเก็บ ${kept + dkhLevels} ลูก Floor / Cap แต่ละระดับจึงให้ +${zoneEffect("cap_floor", 1) * (kept + dkhLevels)} มากกว่า +${zoneEffect("flat", 1)} และสกิลที่ใช้ไปแล้วยกค่าเต๋าทุกลูกอีก +${skillCap} อยู่แล้ว d / kh จึงเพิ่มเต๋าค่าสูงเข้ามาอีก ทั้งสองอย่างเสริมกันจึงดีที่สุด ส่วนการเร่งความเร็วปัจจุบันเพิ่มคะแนนได้น้อยกว่ามาก`;
  return { id, prompt: "เทิร์นสุดท้ายนี้ควรประกอบ Zone แบบไหน คะแนนรวมในเทิร์นจึงเพิ่มมากที่สุด (ทุกแบบใช้แต้มครบ 5)", options, answer: best, explain,
    skillPick: { situation: { style: scenario.style, phase: 4, turn: path.length, totalTurns: path.length, path: path[path.length - 1], speed: scenario.speed, dice: diceText, hideResources: true, usedLabel: "สกิลที่ใช้ไปแล้วในเทิร์นนี้", goal: "ต้องการให้คะแนนรวมในเทิร์นสุดท้ายนี้สูงที่สุด Zone ที่ยังไม่เคยใช้จะเสียเปล่าถ้าไม่ใช้เทิร์นนี้" },
      skillIds: scenario.usedSkillIds, checks: scenario.usedSkillIds.map(() => ({ ok: true, best: false, reason: "" })), answer: [], cardsOnly: true, noReasons: true } };
}

/* ---- final exam: integrated situations that mix the lessons. Facts are shown in a panel above the question. ---- */
function caseQuiz(id, facts, goal, prompt, options, answer, explain) {
  return { id, prompt, options, answer, explain, caseFacts: facts, caseGoal: goal };
}

function examStamina() {
  const race = getRace("TakarazukaKinen");
  const currentTurn = 7; // downhill: costs no lane Stamina, so the lane change ordered now is free to prepare
  const currentLane = 5;
  const stamina = 640;
  const upcoming = race.path.slice(currentTurn); // turns 8..12: the lane picked now takes effect from turn 8
  const costFrom = (lane) => upcoming.reduce((sum, pathId, index) => sum + turnCost(lane, pathId, currentTurn + index + 1), 0);
  const lanes = [4, 3, 2, 1];
  const best = lanes.filter((lane) => costFrom(lane) <= stamina)[0];
  const answer = lanes.indexOf(best);
  const costText = lanes.map((lane) => `เลน ${lane} ใช้ ${formatNumber(costFrom(lane))}`).join(" · ");
  return caseQuiz("final-q1", [
    { label: "สนาม", value: `${race.name.replace(" (GI)", "")} · ${race.turns} เทิร์น`, key: true },
    { label: "ตอนนี้", value: `เทิร์น ${currentTurn}/${race.turns} (${PATH_INFO[race.path[currentTurn - 1]].label}) อยู่เลน ${currentLane}` },
    { label: "เส้นทางที่เหลือ เทิร์น 8–12", value: upcoming.map((pathId) => PATH_INFO[pathId].label).join(" · ") },
    { label: "Stamina ที่เหลือ", value: formatNumber(stamina), warn: true, stat: "stamina" },
  ], "สั่งย้ายเลนตอนนี้จะมีผลตั้งแต่เทิร์น 8 ไม่นับ Draft แดดจัด และโบนัส Guts", "ควรสั่งย้ายไปเลนไหน เพื่อให้ Stamina พอจ่ายถึงเส้นชัย โดยยังอยู่วงนอกที่สุดเท่าที่ทำได้",
    lanes.map((lane) => `เลน ${lane} (<:Stamina:0> ${rules.laneCosts[lane]} ต่อเทิร์น)`), answer,
    `เทิร์น 7 เป็นเนินลง ไม่เสีย Stamina จากเลน การสั่งย้ายตอนนี้จึงไม่มีต้นทุน และมีผลตั้งแต่เทิร์น 8 ส่วนที่เหลือ 5 เทิร์น (${upcoming.map((pathId) => PATH_INFO[pathId].label).join(" · ")}) ต้นทุนรวม = ฐานเลน × 6 (เนินขึ้นนับ 2 เท่า) ${costText} เทียบกับ Stamina ที่เหลือ ${formatNumber(stamina)} เลน ${best} เป็นเลนวงนอกสุดที่ยังพอจ่ายครบ (${formatNumber(costFrom(best))}) ส่วนเลนวงนอกกว่านั้นจะขาดแล้วเกิด Fatigue`);
}

const D = (style, pack, phase) => {
  const rule = rules.dicePreset[style][pack][phase];
  return rule.kh === undefined ? `${rule.d}d` : `${rule.d}d kh${rule.kh}`;
};

function examDice() {
  const style = "End";
  const speed = 24;
  const min = Math.floor(speed / 4);
  const rule = rules.dicePreset[style].Gold[4];
  const kept = rule.kh ?? rule.d;
  const lo = min * kept;
  const hi = speed * kept;
  const offRule = rules.dicePreset[style].White[4];
  return caseQuiz("final-q2", [
    { label: "สาย", value: style },
    { label: "ช่วงแข่ง", value: "Phase 4" },
    { label: "สถานะ", value: "In Pack", key: true },
    { label: "เต๋าตอน In Pack", value: `${D(style, "Gold", 4)} · ทอย ${rule.d} ลูก เก็บ ${kept} ลูกที่สูงสุด`, key: true },
    { label: "เต๋าตอน Off Pack", value: `${D(style, "White", 4)} · ทอย ${offRule.d} ลูก เก็บ ${offRule.kh ?? offRule.d} ลูกที่สูงสุด` },
    { label: "ความเร็วปัจจุบัน", value: String(speed), key: true, stat: "speed" },
  ], "ยังไม่รวมโบนัสจาก Stats ความถนัด สกิล และ Zone", "ผลรวมของเต๋าที่เก็บอย่างเดียว (ก่อนบวกโบนัสอื่น) จะอยู่ระหว่างเท่าไร",
    [`${lo} ถึง ${hi}`, `${min} ถึง ${speed}`, `${lo} ถึง ${speed * rule.d}`, `${min * (offRule.kh ?? offRule.d)} ถึง ${speed * (offRule.kh ?? offRule.d)}`], 0,
    `สาย ${style} ใน Phase 4 ตอน In Pack ใช้ ${D(style, "Gold", 4)} คือทอย ${rule.d} ลูกเก็บ ${kept} ลูก เต๋าแต่ละลูกมีค่าสูงสุดเท่าความเร็วปัจจุบัน ${speed} และต่ำสุดคือ 1 ใน 4 = ${min} ผลรวมที่เก็บ ${kept} ลูกจึงต่ำสุด ${min} × ${kept} = ${lo} และสูงสุด ${speed} × ${kept} = ${hi} ถ้าเป็น Off Pack จะใช้ ${D(style, "White", 4)} (เก็บ ${offRule.kh ?? offRule.d} ลูก) ช่วงจึงต่างออกไป`);
}

function examSkill() {
  const race = getRace("TakarazukaKinen");
  const turn = 9;
  const lane = 3;
  const maxStamina = 1000;
  const stamina = 400;
  const remainingPath = race.path.slice(turn - 1);
  const costs = remainingPath.map((pathId, index) => turnCost(lane, pathId, turn + index));
  const need = costs.reduce((sum, cost) => sum + cost, 0);
  const skillQuiz = skillPickQuiz("final-q3", { style: "Pace", phase: 3, turn, totalTurns: race.turns, path: race.path[turn - 1], lastCorner: race.path.lastIndexOf(2) === turn - 1, mana: 70, stamina: (stamina / maxStamina) * 100, maxStamina, drain: costs[0], need: { total: need, path: remainingPath, lane }, group: "middle", cooldowns: {}, goal: `วิ่งเลน ${lane} ต่อจนจบสนาม ต้องมี Stamina พอจ่ายทุกเทิร์นที่เหลือ ถ้าเทิร์นใดไม่พอจะเกิด Fatigue คะแนนรวมลด 70%` },
    ["acc_020", "vel_033", "rec_010", "vel_023"], "rec_010", {
      vel_033: "เพิ่มคะแนนได้ แต่ Stamina 400 ไม่พอจ่าย 550 จนจบสนาม จะเกิด Fatigue ที่เทิร์น 11",
      vel_023: "ตรงกับทางโค้งของเทิร์นนี้พอดีจึงน่าใช้ แต่ Stamina 400 ไม่พอจ่าย 550 จนจบสนาม จะเกิด Fatigue ที่เทิร์น 11",
    });
  return { ...skillQuiz, prompt: "เทิร์นนี้ควรกดสกิลไหน เพื่อให้ Stamina พอจ่ายจนถึงเส้นชัย โดยไม่เกิด Fatigue",
    explain: `เส้นทางที่เหลือ (${remainingPath.map((pathId) => PATH_INFO[pathId].label).join(" · ")}) ใช้ Stamina ${costs.map(formatNumber).join(" + ")} = ${formatNumber(need)} แต่เหลือแค่ ${stamina} จะไม่พอที่เทิร์น 11 (เนินขึ้นต้องจ่าย ${formatNumber(costs[2])}) Corner Recovery ใช้ได้ในเทิร์นนี้เพราะเป็นทางโค้ง ฟื้น 15% ของ ${formatNumber(maxStamina)} = 150 ทำให้มี ${stamina + 150} พอดีกับ ${formatNumber(need)} (จ่าย Mana 50 จาก 70) ส่วน Corner Adept และ On the Attack เพิ่มคะแนนได้ แต่ Stamina ที่เหลือยังขาด ส่วน Highlander ใช้ได้เฉพาะเนินขึ้น เทิร์นนี้ไม่ใช่` };
}

function examRush() {
  const stat = 4;
  const maxStamina = startingStamina(stat);
  const cost = rushStaminaCost(stat);
  const speed = 26;
  const now = 160;
  const drain = turnCost(3, 1, 8);
  return caseQuiz("final-q4", [
    { label: "ความเร็วปัจจุบัน", value: String(speed), stat: "speed" },
    { label: "Stamina ตอนนี้", value: `${now} / ${formatNumber(maxStamina)}`, warn: true, stat: "stamina" },
    { label: "เทิร์นหน้า", value: `ทางตรง เลน 3 ต้องจ่าย ${drain}`, key: true },
    { label: "Rush", value: "ยังไม่เคยใช้ (ใช้ได้ 1 ครั้งต่อการแข่ง)" },
  ], "คะแนนรวมในเทิร์นหน้าปกติราว 100 ถ้าเกิด Fatigue จะลดลง 70%", "ควรใช้ Rush ตอนนี้หรือไม่",
    [`ใช้ เพราะได้ Score +${speed} ทันที`, `ไม่ควรใช้ Rush ทำให้ Stamina เหลือ ${now - cost} ไม่พอจ่าย ${drain} เกิด Fatigue เสียมากกว่าที่ได้`, `ใช้ เพราะ Stamina ${now} ยังมากกว่า ${drain} ที่ต้องจ่าย`, `ใช้ได้ แล้วค่อย Reroll ถ้าผลไม่ดี`], 1,
    `Rush ได้ Score +${speed} (เท่าความเร็วปัจจุบัน) แต่หัก Stamina 5% ของค่าสูงสุด ${formatNumber(maxStamina)} = ${cost} ทำให้เหลือ ${now - cost} ซึ่งน้อยกว่า ${drain} ที่ต้องจ่ายในเทิร์นหน้า จึงเกิด Fatigue คะแนนรวมเทิร์นหน้าราว 100 ลดลง 70% เสียไปราว 70 มากกว่า +${speed} ที่ได้ ถ้าไม่ใช้ Rush ตอนนี้ Stamina ${now} ยังพอจ่าย ${drain}`);
}

function examReroll() {
  const wit = 6;
  const rank = "B";
  const threshold = rerollThreshold(wit, rank);
  const first = 150;
  const base = 170;
  return caseQuiz("final-q5", [
    { label: "ตอนนี้", value: "เทิร์น 12/12 (เทิร์นสุดท้าย)", key: true },
    { label: "ค่า Wit", value: String(wit), stat: "wit" },
    { label: "ความถนัด Style", value: `${rank} (+${aptitudePercent(rank)}%)` },
    { label: "ผลเต๋าพื้นฐานตอนนี้", value: `${base} (ทอยครั้งแรกได้ ${first} แล้วกด Wit Reroll ไปหนึ่งครั้ง)`, warn: true },
    { label: "สิทธิ์ที่เหลือ", value: "Reroll ปกติ 1 · Wit Reroll 1", key: true },
  ], "สิทธิ์ Reroll ใช้ได้เฉพาะการแข่งนี้ หลังเทิร์นสุดท้ายสิทธิ์ที่เหลือไม่มีประโยชน์ ต้องการผลทอยที่ดีที่สุดโดยไม่เสี่ยงให้ต่ำลง", "เทิร์นสุดท้ายนี้ควรทำอย่างไร",
    [`กด Reroll ปกติ เพราะยังเหลือสิทธิ์ และผลใหม่ต้องดีขึ้น`, `กด Wit Reroll อีกครั้ง เพราะ ${base} ยังต่ำกว่าเกณฑ์ ${threshold} และผลใหม่รับประกันว่าดีกว่า ${base}`, `ไม่กดอะไร เก็บสิทธิ์ไว้ใช้การแข่งครั้งหน้า`, `กด Wit Reroll ไม่ได้อีก เพราะใช้ไปแล้ว 1 ครั้ง`], 1,
    `เกณฑ์ Wit Reroll = Wit × 25 × ความถนัด Style = ${wit} × 25 × ${rules.aptitudeModifier[rank]} = ${threshold} ผลเต๋าพื้นฐาน ${base} ยังต่ำกว่าเกณฑ์ และ Wit Reroll เริ่มแข่งด้วย 2 สิทธิ์ ใช้ไปแล้ว 1 ยังเหลือ 1 กดได้ ผลใหม่รับประกันว่าดีกว่า ${base} ส่วน Reroll ปกติสุ่มใหม่อาจได้ต่ำกว่าเดิม และเมื่อเป็นเทิร์นสุดท้าย สิทธิ์ที่ไม่ใช้จะไม่ถูกเก็บไปการแข่งครั้งหน้า (เริ่มใหม่ทุกการแข่ง) จึงควรใช้ Wit Reroll ที่เหลือให้หมด`);
}

function choice(id, prompt, options, answer, explain) {
  return { id, prompt, options, answer, explain };
}

/* ---- the course ---- */
export function buildCourse({ maxStat = rules.maxCoreStats.main } = {}) {
  const yasuda = getRace("YasudaKinen");
  const takarazuka = getRace("TakarazukaKinen");
  const yasudaTotal = routeCost(yasuda, 3);
  const yasudaFlat = yasuda.turns * rules.laneCosts[3];
  const yasudaLaneBase = rules.laneCosts[3];
  const yasudaRest = yasuda.path.slice(1);
  const countPath = (pathId) => yasudaRest.filter((item) => item === pathId).length;
  const phaseSize = takarazuka.turns / 4;

  const base = [
    {
      id: "stats",
      title: "ค่าสถานะและการอัพ Stats",
      summary: "รู้จักค่าสถานะทั้ง 5 วิธีจัดสรร Stats Points และผลที่เกิดกับการแข่งจริง",
      icon: "stats",
      guide: "stats-skills-zone",
      steps: [
        { id: "stats-1", title: "ยินดีต้อนรับ", lines: [
          "ยินดีต้อนรับสู่หลักสูตรเริ่มต้น ฉันเป็นผู้ฝึกสอนที่จะพาคุณลองระบบก่อนลงสนามจริง",
          "ทุกตัวเลขในบทเรียนนี้มาจาก{green|กติกาการแข่งของจริง} ลองกดลองเล่นได้เต็มที่ ไม่มีอะไรถูกบันทึกลงโปรไฟล์ของคุณ",
          "ใช้ปุ่มย้อนกลับและถัดไปได้ตามสบาย และจะมี Quiz เป็นช่วง ๆ เพื่อเช็กว่าเข้าใจตรงกัน",
        ] },
        { id: "stats-2", title: "การอัพ Stats ทำงานอย่างไร", lines: [
          `สาวม้ามีค่าสถานะ 5 ค่า คือ Speed, Stamina, Power, Guts และ Wit แต่ละค่าปรับได้ตั้งแต่ 1 ถึง ${maxStat}`,
          "**Stats Points** เป็นก้อนเดียวที่ใช้ร่วมกัน เพิ่มค่าหนึ่งต้องใช้แต้มที่เหลือ ถ้าแต้มหมดต้องลดอีกค่าก่อน",
          "ในหน้าปรับค่าสถานะ คุณจัดสรรใหม่ได้เสมอก่อนกดบันทึก และปุ่มรีเซ็ตจะพาทุกค่ากลับไปที่ 1 เพื่อเริ่มจัดใหม่",
        ] },
        { id: "stats-3", title: "ลองจัดสรร Stats", lines: [
          "ลองดูเอง ฉันให้แต้มฝึกไว้ 20 แต้ม ลองเพิ่มทีละค่าแล้วอ่านผลที่เกิดขึ้นด้านล่างของแต่ละค่า",
          "จุดที่ต้องรู้ของ Speed คือนอกจากเพิ่มคะแนนและความเร็วเริ่มต้น ยังขยาย{blue|เพดานความเร็วสูงสุด}ด้วย เพดานคือค่าของสายวิ่งในแต่ละ Phase บวก Speed ความเร็วจะเร่งขึ้นไปจนถึงเพดานนี้แต่ไม่เกิน",
        ], widget: "stat-lab" },
        { id: "stats-4", title: "Quiz: พลังเริ่มต้น", lines: ["เริ่มจากข้อแรก ใช้สิ่งที่เพิ่งเห็นในห้องทดลองได้เลย"],
          quiz: numeric("stats-q1", "สาวม้าที่มี Stamina 6 จะเริ่มแข่งด้วยพลัง (Stamina) เท่าไร", startingStamina(6), [600, 1300, 1500], 2,
            "Stamina เริ่มต้น = 800 + (100 × Stamina) = 800 + 600 = 1,400 ค่า Stamina ไม่ใช่ตัวคูณของ 100 อย่างเดียว เพราะมีฐาน 800 อยู่ก่อน") },
        { id: "stats-5", title: "Quiz: Mana จาก Wit", lines: ["ข้อต่อไปเกี่ยวกับ Wit ซึ่งเป็นแหล่งของ Mana สำหรับสกิล"],
          quiz: numeric("stats-q2", "สาวม้าที่มี Wit 7 จะเริ่มแข่งด้วย Mana เท่าไร", startingMana(7), [70, 107, 180], 2,
            "Mana เริ่มต้น = 100 + (10 × Wit) = 100 + 70 = 170") },
        { id: "stats-6", title: "Quiz: ค่าที่ช่วยรับมือการถูกบัง", lines: ["ข้อสุดท้ายของบทนี้ ลองนึกถึงตอนที่คู่แข่งขวางทางแซง"],
          quiz: choice("stats-q3", "ค่าสถานะไหนช่วยลดโทษ Blocked ได้โดยตรง", ["Speed", "Stamina", "Power", "Wit"], 2,
            "Power ลดโทษ Blocked 1 จุดเปอร์เซ็นต์ต่อ Power 1 แต้ม ส่วน Speed เพิ่มเพดานความเร็วและคะแนน Stamina คือพลังสำรอง และ Wit คือ Mana กับโอกาส Reroll") },
      ],
    },
    {
      id: "aptitudes",
      title: "ความถนัด: ประเภทสนามและสายวิ่ง",
      summary: "ดูว่าสนาม ระยะ และสายวิ่งที่เลือก ใช้ความถนัดตัวไหนบ้าง และเปลี่ยนผลอย่างไร",
      icon: "aptitude",
      guide: "stats-skills-zone",
      steps: [
        { id: "apt-1", title: "ความถนัดมี 3 ชนิด", lines: [
          "ความถนัดคือระดับ G ถึง S ในแต่ละพื้นสนาม ระยะ และสายวิ่ง ระดับยิ่งสูงยิ่งคูณผลได้มากขึ้น",
          "จุดสำคัญคือ ทุกการแข่งใช้ความถนัดเพียง {orange|3 ตัว}เท่านั้น คือพื้นสนาม (Turf หรือ Dirt) ระยะของสนามนั้น และสายวิ่งที่คุณเลือก",
        ] },
        { id: "apt-2", title: "ลองเลือกสนามและสายวิ่ง", lines: [
          "เลือกสนามตัวอย่างและสายวิ่ง แล้วลองเปลี่ยนระดับความถนัด สังเกตว่าตัวที่ไม่เกี่ยวข้องกับสนามนี้ จะไม่มีผลเลย",
        ], widget: "apt-lab" },
        { id: "apt-3", title: "แต่ละความถนัดเปลี่ยนอะไร", lines: [
          "{orange|Track} คูณความเร่งต่อครั้งเป็นขั้นสุดท้าย {blue|Distance} คูณ Speed สำหรับเพดานและเพิ่มคะแนนรวมในเทิร์น เป็นเปอร์เซ็นต์ ส่วน {green|Style} คูณ Mana ที่ฟื้นกับเกณฑ์ Wit Reroll",
          "ดังนั้นการเลือกสนามกับสายวิ่งที่ตรงกับความถนัดสูงของคุณ คือการเพิ่มพลังให้ตัวเองก่อนวิ่งจริงด้วยซ้ำ",
        ] },
        { id: "apt-4", title: "Quiz: เลือกความถนัดให้ถูกตัว", lines: ["มาทดสอบกันว่าใช้ความถนัดถูกตัวหรือไม่"],
          quiz: { ...choice("apt-q1", "ลงแข่งสนามนี้ด้วยสายวิ่ง Late ระบบใช้ความถนัดใดบ้าง", [
            "Dirt, Long และ Late", "Turf, Long และ Late", "Turf, Medium และ Late", "ใช้ความถนัดสูงสุดสามตัวของสาวม้า"], 1,
            "ระบบใช้เฉพาะความถนัดที่ตรงกับพื้นสนาม ระยะ และสายวิ่งที่เลือกในการแข่งนั้น สนามนี้คือ Turf ระยะ Long และเลือกสายวิ่ง Late ตัวอื่นไม่มีผลในรอบนี้"),
            visual: { raceId: "TennoShoSpring", style: "Late" } } },
        { id: "apt-5", title: "Quiz: Distance B", lines: ["ลองกลับไปดูหน้าที่ 2"],
          quiz: numeric("apt-q2", "ความถนัด Distance ระดับ B เพิ่มคะแนนรวมในเทิร์นกี่เปอร์เซ็นต์", aptitudePercent("B"), [5, 15, 30], 1,
            `ระดับ B +${aptitudePercent("B")}% โดยส่งผลต่อผลรวมคะแนนในเทิร์น และ ค่าเพดานความเร็วสูงสุดด้วย`,
            (value) => `+${value}%`) },
        { id: "apt-6", title: "Quiz: Track ส่งผลกับอะไร", lines: ["ข้อสุดท้ายของบทนี้"],
          quiz: choice("apt-q3", "ความถนัด Track (Turf / Dirt) เปลี่ยนค่าใดโดยตรง", [
            "คะแนนจาก Power และการลดโทษ Blocked", "ความเร่งต่อครั้ง เป็นตัวคูณขั้นสุดท้าย", "จำนวน Mana ที่ฟื้นต่อเทิร์น", "Stamina ที่ใช้ในเลนของเลน"], 1,
            "Track aptitude คูณความเร่งต่อครั้งเป็นขั้นสุดท้ายเท่านั้น ไม่เปลี่ยนการลด Blocked Mana เป็นของ Style และ Stamina ที่ใช้ต่อเลนไม่ขึ้นกับความถนัด") },
      ],
    },
    {
      id: "paths-lanes",
      title: "เส้นทาง เทิร์น เลนวิ่ง และ การใช้ Stamina",
      summary: "อ่านเส้นทางของสนาม แบ่ง Phase และวางแผนใช้ Stamina ตามเลนที่เลือก",
      icon: "route",
      guide: "races",
      steps: [
        { id: "route-1", title: "สนามหนึ่งแห่งประกอบด้วยอะไร", lines: [
          "ทุกสนามมีข้อมูลหลัก 3 อย่าง คือ {orange|Track} (พื้นสนาม Turf หรือ Dirt) {orange|Distance} (ระยะ Sprint, Mile, Medium หรือ Long) และ{orange|เส้นทาง}ที่เรียงเป็นรายเทิร์น จำนวนช่องในเส้นทางก็คือจำนวนเทิร์นของการแข่ง",
          "ยิ่งระยะไกล เทิร์นยิ่งมาก สนาม Sprint และ Mile มี 8 เทิร์น Medium มี 12 และ Long มี 16 เทิร์น ระบบแบ่งสนามเป็น {blue|4 Phase} เท่า ๆ กัน ได้ Phase ละ 2, 3 และ 4 เทิร์นตามลำดับ",
          "ลองกดเลือกสนามทั้ง 4 แห่งด้านล่าง ดู Track, Distance และเส้นทางของแต่ละเทิร์น",
        ] },
        { id: "route-2", title: "เส้นทางทั้ง 4 แบบ", lines: [
          "ต่อจากข้อมูลสนาม มาดูเส้นทางของแต่ละเทิร์น มีอยู่ 4 แบบ คือ ทางตรง ทางโค้ง เนินขึ้น และเนินลง ซึ่งส่งผลกับการ Run และ Stamina ในเทิร์นนั้น",
          "สิ่งที่ควรจำก่อนคือ Stamina ที่ต้องใช้ในเส้นทางนั้น ๆ เช่น {red|เนินขึ้นใช้ Stamina 2 เท่า} {green|เนินลงไม่เสีย Stamina จากเลน} ส่วนทางตรงกับทางโค้งใช้ตามค่าพื้นฐานของเลน",
        ], widget: "path-guide" },
        { id: "route-4", title: "Stamina ที่ต้องใช้ในแต่ล่ะเลน", lines: [
          "นอกจากเส้นทางของสนามแล้ว สาวม้ายังเลือก{orange|เลน}ที่วิ่งได้ด้วย สนามแข่งมีทั้งหมด 6 เลน เพื่อที่จะให้สาวม้าวิ่งได้จนจบการแข่งขันโดยไม่หมดแรงก่อน การเลือกใช้เลนให้เหมาะสมกับ Stamina จึงสำคัญมาก โดยการวิ่งในเลนที่ 1 จะใช้ Stamina น้อยที่สุดคือ 90 และเพิ่มขึ้น 10 ต่อเลนไปจนถึงเลนที่ 6 ที่ใช้ Stamina มากที่สุดคือ 140",
          "ทุกครั้งที่ใช้คำสั่ง {orange|/game run} สาวม้าต้อง{red|จ่าย Stamina} ของเทิร์นนั้นหนึ่งครั้ง ตามเลนที่สาวม้าคนนั้นวิ่งอยู่ ดังนั้นเลนที่เลือกจึงกำหนดว่า Stamina จะหมดเร็วหรือช้า",
        ], widget: "lane-track" },
        { id: "route-lane", title: "การเปลี่ยนเลนและคำสั่ง", lines: [
          "เลนของแต่ละเทิร์นเลือกด้วยคำสั่ง {orange|/game lane target_lane:1-6} เช่น พิมพ์ /game lane target_lane:2 เพื่อไปเลน 2",
          "เลนที่เลือกจะ{red|มีผลเมื่อเริ่มเทิร์นถัดไป} ไม่ใช่เทิร์นปัจจุบัน จึงต้องวางแผนเปลี่ยนเลนล่วงหน้าก่อนเข้าเทิร์นถัดไป ถ้าอยากอยู่เลนใน ๆ ตอน Stamina ตึง หรือหลบคู่แข่งที่บังอยู่ ต้องเลือกก่อนจบเทิร์น",
          "ถ้าไม่เลือกเลนใหม่ สาวม้าจะวิ่งต่อในเลนเดิม สกิลย้ายเลนบางชนิดเท่านั้นที่ย้ายไปเลนที่จองไว้ได้ทันที",
        ] },
        { id: "route-3", title: "ลองคำนวณ Stamina ทั้งสนาม", lines: [
          "รวมสิ่งที่เรียนมาก่อนหน้านี้ นำเส้นทางของสนามและประเภทเส้นทางมาคำนวณว่า Stamina ที่มีพอวิ่งจนถึงเส้นชัยหรือไม่ โดยคิดคร่าว ๆ ด้วยเกณฑ์ {orange|100 Stamina ต่อเทิร์น} แล้วคูณตามประเภทเส้นทาง",
          "ลองเลือกสนามและค่า Stamina ของสาวม้า แล้วดู Stamina ที่ต้องใช้ในแต่ละเทิร์น ถ้า Stamina หมดก่อนจบสนามจะเกิด {red|Fatigue} ทำให้คะแนนที่ได้จากวิ่งในเทิร์นนั้นลดลง",
        ], widget: "route-lab" },
        { id: "route-fatigue", title: "Fatigue: เมื่อ Stamina ไม่พอ", lines: [
          "{red|Fatigue} คือโทษที่เกิดเมื่อ Stamina ที่เหลือ{orange|ไม่พอจ่าย}ความต้องการ Stamina ของ Run ในเทิร์นนั้น ผลคือ{red|คะแนนรวมในเทิร์นลดลง 70%} แต่สาวม้ายังวิ่งต่อได้",
          "ดูรายละเอียดด้านบนแล้วจะเห็นว่าทำไมต้องวางแผน Stamina ให้พอถึงเส้นชัย",
        ] },
        { id: "route-5", title: "Quiz: Phase", lines: ["เริ่มจากการอ่าน Phase ของสนามจริง"],
          quiz: { ...numeric("route-q1", `สนาม ${takarazuka.name} มี ${takarazuka.turns} เทิร์น เทิร์นที่ 7 อยู่ใน Phase ที่เท่าไร ?`, phaseOf(7, takarazuka.turns), [1, 2, 4], 2,
            `สนามนี้มี ${takarazuka.turns} เทิร์น แบ่งเป็น 4 Phase เท่า ๆ กัน จึงได้ Phase ละ ${phaseSize} เทิร์น เทิร์น 1–${phaseSize} คือ Phase 1 เทิร์น ${phaseSize + 1}–${phaseSize * 2} คือ Phase 2 และเทิร์น ${phaseSize * 2 + 1}–${phaseSize * 3} คือ Phase 3 เทิร์น 7 จึงอยู่ใน Phase ${phaseOf(7, takarazuka.turns)}`,
            (value) => `Phase ${value}`),
            visual: { raceId: takarazuka.id, path: true, highlight: [7] } } },
        { id: "route-6", title: "Quiz: Stamina ที่ต้องใช้ในเนินขึ้น", lines: ["ข้อนี้เกี่ยวกับ Stamina ที่ต้องใช้ในเลนบนเส้นทางต่าง ๆ"],
          quiz: numeric("route-q2", "หากในเทิร์นที่ 3 เป็นเนินขึ้น ถ้าสาวม้าอยู่ในเลน 4 จะต้องจ่าย Stamina เท่าไร ?", turnCost(4, 3, 3), [120, 180, 360], 1,
            `เลน 4 ใช้ ${rules.laneCosts[4]} STA ต่อเทิร์น เนินขึ้นใช้เป็น 2 เท่า จึงเป็น ${rules.laneCosts[4]} × 2 = ${turnCost(4, 3, 3)} STA`) },
        { id: "route-7", title: "Quiz: Stamina ที่ต้องใช้ทั้งสนาม", lines: [
          "ข้อนี้ท้าทายขึ้น ดูสนามและเส้นทางของแต่ละเทิร์นในภาพด้านบน ลองใช้เครื่องมือในห้องทดลองเมื่อครู่ช่วยก็ได้ ย้อนกลับไปดูได้ตลอด",
        ], quiz: { ...numeric("route-q3", `${yasuda.name} วิ่งในเลนที่ 3 ตลอดทั้งการแข่ง จะต้องใช้ Stamina รวมอย่างน้อยเท่าไรจึงจะวิ่งได้จนจบพอดี ?`, yasudaTotal, [yasudaFlat, yasudaFlat - rules.laneCosts[3] + 100, yasudaTotal + 110], 2,
          `เทิร์น 1 ใช้ 100 STA ทุกเลน เทิร์นที่เหลือเลน 3 ใช้ ${yasudaLaneBase} STA ต่อเทิร์น ทางตรงและทางโค้งรวม ${countPath(1) + countPath(2)} เทิร์น = ${formatNumber((countPath(1) + countPath(2)) * yasudaLaneBase)} เนินขึ้น ${countPath(3)} เทิร์น เทิร์นละ ${yasudaLaneBase * 2} = ${formatNumber(countPath(3) * yasudaLaneBase * 2)} เนินลง ${countPath(4)} เทิร์น = 0 รวมกับเทิร์น 1 ได้ ${formatNumber(yasudaTotal)} STA`),
          visual: { raceId: yasuda.id, lane: 3, path: true } } },
        { id: "route-8", title: "Quiz: เมื่อ Stamina หมด", lines: ["ข้อสุดท้ายของบทนี้ เรื่องที่ผู้เล่นใหม่มักกลัวที่สุด"],
          quiz: choice("route-q4", "ถ้า Stamina เหลือไม่พอจ่ายในรอบนั้นจะเกิดอะไรขึ้น", [
            "สาวม้าหยุดวิ่งทันที", "เกิด Fatigue คะแนนรวมในเทิร์น ลดลง แต่ยังวิ่งต่อได้", "ระบบข้ามเทิร์นนั้นให้", "Mana ถูกหักแทน"], 1,
            "สาวม้าไม่หยุดวิ่ง แต่ถ้า Stamina ไม่พอจ่ายในเทิร์นนั้น จะเกิด Fatigue คะแนนรวมในเทิร์นลดลง 70% เหลือแค่ 30% เช่น ปกติได้ 36 จะเหลือ 11 จึงควรวางแผนเลนและเส้นทางไม่ให้ Stamina หมดก่อนจบสนาม") },
      ],
    },
    {
      id: "skills-zone",
      title: "Skills และ Zone",
      summary: "เข้าใจ Mana ลำดับการใช้สกิล และประกอบ Zone จากแต้มที่มีให้ได้อย่างคุ้มค่า",
      icon: "skill",
      guide: "stats-skills-zone",
      steps: [
        { id: "skill-2", title: "Mana: ค่าใช้งานสกิล", lines: [
          "จากหน้าที่แล้ว สกิลทุกอันต้องจ่าย {orange|Mana} เมื่อใช้ Mana จึงเป็นเหมือน{orange|งบประมาณ}ของสกิล ถ้าไม่มี Mana ก็ใช้สกิลไม่ได้ แม้เข้าเงื่อนไขครบแล้ว",
          "Mana มาจากค่า {green|Wit} เริ่มแข่งด้วย 100 + 10 × Wit แล้วฟื้นทุกเทิร์นตามความถนัดสายวิ่ง ยิ่ง Wit สูง ยิ่งมีงบมาก ใช้สกิลได้บ่อยขึ้น",
        ], widget: "mana-lab" },
        { id: "skill-4", title: "Zone คืออะไร", lines: [
          `Zone เป็นความสามารถพิเศษแยกจากสกิล 4 ช่อง คุณมี ${rules.zonePoints} แต้มให้ประกอบเอง ทุกทางใช้ 1 แต้มต่อ 1 ระดับ และเลือกแต่ละทางได้ไม่เกิน ${rules.zoneMaxPerField} ระดับ`,
          "Zone ใช้ได้เพียง {red|1 ครั้งต่อการแข่ง} และใช้ก่อน Run เลือกจังหวะที่ผลคุ้มที่สุด",
        ] },
        { id: "skill-7", title: "Quiz: Zone ฟื้น Stamina", lines: ["ข้อสุดท้ายของบทนี้ ลองคำนวณผลของ Zone จากตัวเลขจริง"],
          quiz: numeric("skill-q3", `สาวม้ามี Stamina สูงสุด 1,400 ตอนนี้เหลือ 280 ใช้ Zone ฟื้น Stamina 3 ระดับ หลังใช้ Zone จะมี Stamina เท่าไร`, 280 + 1400 * zoneEffect("self_heal_stamina", 3) / 100, [420, 980, 1400], 1,
            `Zone ฟื้น Stamina ${rules.zoneValue.self_heal_stamina}% ต่อระดับ คิดจาก Stamina สูงสุด ไม่ใช่ที่เหลืออยู่ 3 ระดับ = ${zoneEffect("self_heal_stamina", 3)}% ของ 1,400 = 420 บวกกับที่เหลือเดิม 280 ได้ 700 (ไม่เกินค่าสูงสุด)`) },
      ],
    },
    {
      id: "preparation",
      title: "เตรียมตัวก่อนลงสนาม",
      summary: "รวมทุกอย่างเป็นแผนก่อนแข่ง และสอบรวมก่อนจบหลักสูตร",
      icon: "prepare",
      guide: "running-styles",
      steps: [
        { id: "prep-1", title: "ลำดับการเตรียมตัว", lines: [
          "ก่อนลงสนามจริง ให้เตรียมตัวตามลำดับ จนถึงขั้นเข้าร่วมการแข่ง",
          "ดูลำดับทั้ง 4 ขั้นด้านบน แต่ละขั้นเชื่อมกับสิ่งที่เรียนมาในบทก่อนหน้า",
        ] },
        { id: "prep-2", title: "ลองวางแผนสนามจริง", lines: [
          "เลือกสนามและสายวิ่ง กระดานนี้จะสรุปให้ว่าความถนัดตัวไหนมีผล ต้องระวังเส้นทางตรงไหน และเลนที่เลือกกินพลังเท่าไร",
        ], widget: "prep-board" },
        { id: "prep-3", title: "สอบรวม ข้อ 1: วางแผนเลนด้วย Stamina ที่เหลือ", lines: ["ถึงเวลาสอบรวม 5 ข้อ แต่ละข้อเป็นสถานการณ์ที่ต้องเอาความรู้จากหลายบทมาใช้ร่วมกัน ดูข้อมูลในกรอบให้ครบก่อนตอบ"],
          quiz: examStamina() },
        { id: "prep-4", title: "สอบรวม ข้อ 2: อ่านเต๋าจากสาย ความเร็ว และสถานะ", lines: ["ข้อนี้ต้องใช้ทั้งตารางเต๋า สถานะ In Pack ความเร็วปัจจุบัน และกติกาการเก็บเต๋า"],
          quiz: examDice() },
        { id: "prep-5", title: "สอบรวม ข้อ 3: เนินขึ้น Stamina และ Mana", lines: ["ข้อนี้ต้องดูเส้นทาง เลน Stamina Mana และเงื่อนไขของสกิลพร้อมกัน"],
          quiz: examSkill() },
        { id: "prep-6", title: "สอบรวม ข้อ 4: Rush กับ Fatigue", lines: ["ข้อนี้ต้องเทียบผลได้ของ Rush กับผลเสียถ้า Stamina ไม่พอ"],
          quiz: examRush() },
        { id: "prep-7", title: "สอบรวม ข้อ 5: Reroll กับ Wit", lines: ["ข้อสุดท้าย ต้องใช้ทั้งค่า Wit ความถนัด และสิทธิ์ Reroll ที่เหลือ"],
          quiz: examReroll() },
      ],
    },
  ];

  const byId = Object.fromEntries(base.map((chapter) => [chapter.id, chapter]));
  const extra = extraChapters();
  const stats = insertSteps(byId.stats, "stats-3", [extra.statsSnapshot]);
  const aptitudes = moveStep(insertSteps(byId.aptitudes, "apt-1", [extra.aptRanks]), "apt-3", "apt-rank");
  const skillsBase = insertSteps(insertSteps(insertSteps(byId["skills-zone"], "skill-2", [extra.skillWeb]), "skill-4", [extra.zoneWeb]), "zone-web", [extra.comboLab, extra.comboQ1, ...extra.skillScenarios]);
  const skillEffectsStep = { id: "skill-effects", title: "สกิลทำอะไรได้บ้าง", lines: [
    "แต่ละสกิลจะมี {orange|ผล}ต่างกันออกไปตามประเภท เช่น Velocity จะเน้นการเพิ่มคะแนน, Acceleration จะเน้นการเร่งความเร็วปัจจุบันขึ้นและเพิ่มจำนวนลูกเต๋า, Recovery จะเน้นการฟื้นฟู Stamina",
    "ด้านบนแสดงสกิลตามไอคอน บอกว่ากลุ่มไหนเน้นผลอะไร และ keyword ที่จะเห็นในการ์ดสกิล",
  ] };
  const allSkillSteps = [extra.skillIntro, skillEffectsStep, ...skillsBase.steps];
  const ZONE_STEP_IDS = ["skill-4", "zone-web", "sit-3", "skill-7"];
  const stepById = Object.fromEntries(allSkillSteps.map((step) => [step.id, step]));
  const skills = {
    ...skillsBase,
    id: "skills-wit",
    title: "Skill และค่า Wit",
    summary: "เข้าใจ Mana ที่มาจากค่า Wit ลำดับการใช้สกิล การรวมสกิลหลายตัว และเลือกสกิลให้เหมาะกับสถานการณ์",
    steps: allSkillSteps.filter((step) => !ZONE_STEP_IDS.includes(step.id)),
  };
  const zone = {
    id: "zone",
    title: "Zone",
    summary: "ประกอบ Zone จากแต้มที่มีให้ ลองตั้งแบบเว็บจริง และเลือกจังหวะใช้ให้คุ้มที่สุด",
    icon: "skill",
    guide: "stats-skills-zone",
    steps: ZONE_STEP_IDS.map((id) => stepById[id]),
  };
  const prep = insertSteps(byId.preparation, "prep-2", [extra.prepStrategy]);
  const styleDice = {
    id: "style-dice",
    title: "ความเร็วปัจจุบัน ขีดจำกัดสูงสุด และควาามเร่ง",
    summary: "รู้จักความเร็วปัจจุบัน ค่าเร่งความเร่ง และช่วงค่าของเต๋าที่เปลี่ยนตามความเร็ว",
    icon: "dice",
    guide: "running-styles",
    steps: extra.speedSteps,
  };
  return applyExtras([extra.firstRace, stats, aptitudes, styleDice, byId["paths-lanes"], extra.readTurn, extra.blockedRush, skills, zone, extra.reroll, prep, extra.practiceRace]);
}

function moveStep(chapter, stepId, afterId) {
  const moving = chapter.steps.find((step) => step.id === stepId);
  if (!moving) return chapter;
  const rest = chapter.steps.filter((step) => step.id !== stepId);
  const at = rest.findIndex((step) => step.id === afterId) + 1;
  return { ...chapter, steps: [...rest.slice(0, at), moving, ...rest.slice(at)] };
}

function insertSteps(chapter, afterId, steps) {
  const index = chapter.steps.findIndex((step) => step.id === afterId);
  const at = index < 0 ? chapter.steps.length : index + 1;
  return { ...chapter, steps: [...chapter.steps.slice(0, at), ...steps, ...chapter.steps.slice(at)] };
}

/* Illustrations and info cards per step. Illustration + title show immediately; facts, labs and
   quizzes animate in once the trainer has finished speaking. */
const mobPortrait = (name) => `${import.meta.env.BASE_URL}mobs/${name}.webp`;

const STEP_EXTRAS = {
  "stats-1": { image: { src: statsImage, alt: "หน้าค่าสถานะ ความถนัด Skill Loadout และ Zone", caption: "หน้าโปรไฟล์: ค่าสถานะ ความถนัด สกิล และ Zone" } },
  "apt-rank": { infographic: { type: "ranks", banner: "ระดับยิ่งสูง ยิ่งเพิ่มมาก ทุกระดับเพิ่มขึ้นทีละ 5%", items: RANKS.map((rank) => ({ rank, value: `+${aptitudePercent(rank)}%` })) } },
  "turn-2": { widget: "pack-lab" },
  "dice-1": { infographic: { type: "cards", banner: "เต๋าของแต่ละสายใช้ต่างกันตามสถานะ", items: [
    { image: mobPortrait("silent_suzuka"), icon: "style", accent: "green", tag: "Front · สายหนี", title: "เด่นตอนวิ่งเดี่ยว", value: "Off Pack", text: "ตั้งแต่ Phase 2 ได้เต๋าดีกว่าเมื่อไม่มีใครอยู่ใกล้ (Phase 1 กลับกัน)" },
    { image: mobPortrait("almond_eye"), icon: "style", accent: "orange", tag: "Pace · สายเกาะกลุ่ม", title: "เด่นตอนเกาะกลุ่ม", value: "In Pack", text: "ช่วง Phase 2–3 ได้เต๋าดีกว่าเมื่ออยู่ในกลุ่ม" },
    { image: mobPortrait("still_in_love"), icon: "style", accent: "blue", tag: "Late · สายเร่งแซง", title: "ท้ายเกมเด่นในกลุ่ม", value: "In Pack", text: "ต้นเกมได้เต๋าน้อย แต่ Phase 3–4 อยู่ในกลุ่มแล้วได้เต๋าดีขึ้นมาก" },
    { image: mobPortrait("orfevre"), icon: "style", accent: "purple", tag: "End · สายไล่ท้าย", title: "สลับตามช่วง", value: "Off Pack → In Pack", text: "Phase 3 วิ่งเดี่ยวดีกว่า แต่ Phase 4 อยู่ในกลุ่มดีกว่า" },
  ] } },
  "turn-1": { image: { src: dicePreviewImage, alt: "การ์ดผลทอยจากบอท", caption: "ตัวอย่างผลทอยจริงจากบอท: Phase 3 · เทิร์น 5 · ทางตรง · In Pack · เลน 6 · ความเร็วปัจจุบัน 16 · คะแนนรวมในเทิร์น 36" } },
  "speed-card": { image: { src: dicePreviewImage, alt: "การ์ดผลทอยจากบอท แสดงความเร็วปัจจุบัน 16", caption: "ดูหัวข้อสีเขียวด้านบนของการ์ด: ความเร็วปัจจุบัน 16 · เต๋าทอยได้ 8 และ 6" } },
  "route-lane": { infographic: { type: "flow", banner: "ลำดับการย้ายเลน", items: [
    { icon: "run", accent: "orange", tag: "ขั้น 1", title: "/game run", text: "วิ่งเทิร์นนี้และจ่าย Stamina ตามเลนปัจจุบัน" },
    { icon: "route", accent: "blue", tag: "ขั้น 2", title: "/game lane target_lane:N", text: "เลือกเลน 1–6 สำหรับเทิร์นถัดไป ใช้ได้หลัง Run" },
    { icon: "condition", accent: "green", tag: "ขั้น 3", title: "ยืนยันจบเทิร์น", text: "เมื่อทุกคนเลือกครบ ระบบสรุปเทิร์น" },
    { icon: "cooldown", accent: "red", tag: "ขั้น 4", title: "เริ่มเทิร์นถัดไป", text: "ระบบย้ายไปเลนที่เลือกให้ และคิดต้นทุนตามเลนใหม่" },
  ] } },
  "route-fatigue": { image: { src: fatigueCardImage, alt: "การ์ดผลทอยที่เกิด Fatigue แสดง -70%STA และ Stamina เหลือ 0", caption: "ตัวอย่างการ์ดผลทอยจริงเมื่อเกิด Fatigue: โบนัสแสดง “-70%STA” คะแนนรวมในเทิร์นจึงเหลือ 25" }, infographic: { type: "rows", items: [
    { icon: "condition", accent: "orange", tag: "เมื่อไรเกิด", title: "Stamina ไม่พอกับความต้องการในเทิร์นนั้น", text: "เมื่อหัก Stamina ที่ต้องใช้จากเลนและเส้นทางแล้ว Stamina เหลือไม่เพียงพอกับค่าใช้จ่าย เช่นมี 80 Stamina แต่การวิ่งเทิร์นนี้ใช้ 90 ก็จะเข้าเงื่อนไข Fatigue (หากเหลือ 0 พอดีจะไม่เกิด Fatigue)" },
    { icon: "limit", accent: "red", tag: "ผลที่เกิด", title: "คะแนนรวมในเทิร์น −70%", value: "83 → 25", text: "ตัวอย่างในการ์ด: ทอยเก็บ 29 + 24 = 53 บวกโบนัส Stats 8 + 1 + 4 + 6 = 19 เป็น 72 บวกความถนัดระยะ 15% ได้ราว 83 แล้วหัก -70%STA เหลือ 25 เสียไปราว 58 คะแนน" },
    { icon: "run", accent: "green", tag: "ยังวิ่งต่อได้", title: "ไม่หยุด ไม่ข้ามเทิร์น", text: "แม้ว่า Stamina จะลดลงถึง 0 ก็ยังคงสามารถวิ่งต่อไปจนจบการแข่งได้ แต่ถ้ายังมี Stamina ไม่พอจ่ายอีกก็จะเกิด Fatigue ซ้ำ" },
    { icon: "route", accent: "blue", tag: "วิธีเลี่ยง", title: "วางแผนเลนและเส้นทาง", text: "วางแผนการวิ่งล่วงหน้าเช่นการเลือกวิ่งในเลนใน 1-3 เพื่อใช้ Stamina อย่างประหยัด หรือการเพิ่ม Stamina เริ่มต้นมากกว่าความต้องการเล็กน้อยเพื่อป้องกันกรณีฉุกเฉิน" },
  ] } },
  "pr-review-prep": { infographic: { type: "vertical", banner: "เตรียมตัวก่อนแข่ง · ขยายความ", items: [
    { title: "สร้างโปรไฟล์บน Website", text: "ในบทนี้ใช้ข้อมูลฝึก ไม่กระทบโปรไฟล์จริงของคุณ" },
    { title: "ดูข้อมูลสนาม", text: "Pre-Race เป็น Turf ระยะ Mile ดูเส้นทางแต่ละเทิร์นและคำนวณ Stamina ที่ต้องใช้ (บทที่ 5)" },
    { title: "จัด Status", text: "แบ่งแต้มฝึกให้ครบ เน้น Stamina ให้พอจนจบสนาม และ Wit สำหรับ Mana (บทที่ 2 และ 8)" },
    { title: "เลือก Skill 4 ช่อง", text: "เลือกสกิลที่ตรงกับเงื่อนไขของเส้นทางและมี Mana พอใช้ (บทที่ 8)" },
    { title: "สร้าง Zone Build", text: "ใช้แต้ม Zone ให้ครบ จำไว้ว่าใช้ได้ 1 ครั้งต่อการแข่ง เก็บไว้เทิร์นที่คุ้มที่สุด (บทที่ 9)" },
    { title: "เริ่มแข่ง", text: "ในสนามจริงคือ Join ห้อง แต่ที่นี่กดปุ่มเริ่มแข่งเพื่อลงสนามกับ rookie" },
  ] } },
  "pr-review-turn": { infographic: { type: "vertical", banner: "หนึ่งเทิร์น · ขยายความ", items: [
    { title: "เริ่มเทิร์น พร้อมแสดงเลนวิ่งของแต่ละคน", tag: "อัตโนมัติ", accent: "orange", text: "ดู Phase เลนของตัวเอง และคู่แข่งที่อยู่ใกล้ เพื่อเดาว่าจะเป็น In Pack หรือ Off Pack (บทที่ 6)" },
    { title: "ใช้งาน Skill / Zone", cmd: "/game skill", tag: "ไม่บังคับ", optional: true, accent: "blue", text: "ตรวจเงื่อนไข Cooldown และ Mana ก่อนกด สกิลหลายตัวรวมผลกันได้ (บทที่ 8 และ 9)" },
    { title: "ใช้ Run เพื่อวิ่งในเทิร์นนั้น", cmd: "/game run", tag: "ต้องทำ", text: "ทอยเต๋าและบวกโบนัส จ่าย Stamina ตามเลน ถ้าไม่พอจะเกิด Fatigue (บทที่ 5)" },
    { title: "Reroll / Wit Reroll", tag: "ไม่บังคับ", optional: true, accent: "blue", text: "ถ้าผลต่ำและยังมีสิทธิ์ ทอยใหม่ได้ ผลใหม่แทนผลเดิมแม้จะแย่กว่า (บทที่ 10)" },
    { title: "เมื่อทุกคน Run", cmd: "/game unconfirmed", tag: "รอผู้เล่นอื่น", accent: "orange", text: "ในสนามฝึก คู่แข่ง rookie จะ Run ให้เอง" },
    { title: "Bot คำนวณผลคะแนนและตำแหน่งปัจจุบัน", tag: "อัตโนมัติ", accent: "orange", text: "ดูผลว่าถูก Blocked หรือได้ Draft หรือไม่ (บทที่ 7)" },
    { title: "ใช้งานการเปลี่ยน Lane, Rush และ Delay", cmd: "/game lane target_lane:N", tag: "ไม่บังคับ", optional: true, accent: "blue", text: "เลนมีผลเทิร์นถัดไป Rush ใช้ได้ 1 ครั้ง ระวัง Stamina และ Fatigue (บทที่ 5 และ 7)" },
    { title: "ยืนยันผลและเพิ่ม Score จากรอบนั้น", tag: "ต้องทำ", text: "กดยืนยันเพื่อจบเทิร์น" },
    { title: "เทิร์นถัดไป จนครบทุกเทิร์น", tag: "จบเมื่อครบเทิร์น", accent: "red", text: "ผู้ที่มี Score สูงสุดเป็นผู้ชนะ ชนะอันดับ 1 แล้วกดยืนยันจบการสอน" },
  ] } },
  "first-prep": { infographic: { type: "vertical", banner: "ก่อนแข่งขัน", items: [
    { title: "สร้างโปรไฟล์บน Website", text: "ล็อกอินและสร้างโปรไฟล์สาวม้าของคุณ" },
    { title: "ดูข้อมูลสนาม", text: "ดูพื้นสนาม ระยะ และเส้นทางของสนามที่จะแข่ง" },
    { title: "จัด Status", text: "แบ่งแต้มให้ Speed, Stamina, Power, Guts และ Wit" },
    { title: "เลือก Skill 4 ช่อง", text: "ติดตั้งสกิลที่หน้า Skills" },
    { title: "สร้าง Zone Build", text: "แบ่งแต้ม Zone ที่หน้า Profile" },
    { title: "Join ห้องแข่งขัน", text: "กด Join ในห้องบน Discord แล้วเลือกสไตล์การวิ่ง" },
  ] } },
  "first-turn": { infographic: { type: "vertical", banner: "ระหว่างแข่งขัน · ทำซ้ำทุกเทิร์น", items: [
    { title: "เริ่มเทิร์น พร้อมแสดงเลนวิ่งของแต่ละคน", tag: "อัตโนมัติ", accent: "orange" },
    { title: "ใช้งาน Skill / Zone", cmd: "/game skill", tag: "ไม่บังคับ", optional: true, accent: "blue", text: "ผลรวมเข้าการวิ่งของเทิร์นนี้" },
    { title: "ใช้ Run เพื่อวิ่งในเทิร์นนั้น", cmd: "/game run", tag: "ต้องทำ", text: "ถ้าไม่พอใจผลและยังมีสิทธิ์ กด Reroll ได้" },
    { title: "เมื่อทุกคน Run", cmd: "/game unconfirmed", tag: "รอผู้เล่นอื่น", accent: "orange", text: "ดูได้ว่าใครยังไม่ Run" },
    { title: "Bot คำนวณผลคะแนนและตำแหน่งปัจจุบัน", tag: "อัตโนมัติ", accent: "orange" },
    { title: "ใช้งานการเปลี่ยน Lane, Rush และ Delay", cmd: "/game lane", tag: "ไม่บังคับ", optional: true, accent: "blue", text: "ใช้ได้หากต้องการ" },
    { title: "ยืนยันผลและเพิ่ม Score จากรอบนั้น", tag: "ต้องทำ" },
    { title: "เทิร์นถัดไป", tag: "วนกลับขึ้นไปที่ขั้นแรก", accent: "orange" },
  ] }, facts: [
    { title: "ที่ต้องทำจริง", text: "ขั้นบังคับมีแค่ Run และยืนยันจบเทิร์น ถ้าไม่เลือกเลน จะอยู่เลนเดิม" },
    { title: "เมื่อไรขึ้นเทิร์นใหม่", text: "เมื่อทุกคนยืนยันแล้ว หรือหมดเวลาโดยที่ทุกคน Run ครบแล้ว ระบบจะไปต่อให้เอง" },
  ] },
  "first-end": { infographic: { type: "vertical", banner: "จบการแข่งขัน", items: [
    { title: "ผู้เล่นทุกคนเล่นจนครบจำนวนเทิร์น", text: "จำนวนเทิร์นกำหนดตามสนาม เช่น 8, 12 หรือ 16" },
    { title: "รวม Score", accent: "blue" },
    { title: "ประกาศอันดับ", accent: "blue", text: "สรุปอันดับพร้อมบทบรรยายในห้อง และบันทึกลง Race History" },
    { title: "ผู้ที่มี Score สูงสุดเป็นผู้ชนะ", accent: "red" },
  ] }, facts: [
    { title: "ปิดห้องหลังจบ", text: "เกมในห้องถูกลบหลังประกาศผล ถ้าจะแข่งต่อต้องสร้างห้องใหม่ด้วย /game create" },
    { title: "จบก่อนเวลา", text: "เจ้าของห้องหรือแอดมินใช้ /game close เพื่อลบเกมได้ ห้องจะถูกลบออกจากระบบจองทันทีและไม่คืนโควต้า" },
    { title: "Official กับ Practice", text: "เจ้าของห้องเลือกประเภทก่อนเริ่ม ผลนับลงอันดับทางการเฉพาะห้อง Official ห้องปกติเป็น Practice" },
  ] },
  "stats-2": { infographic: { type: "stat-rows", banner: "ค่าสถานะ 5 ค่า · ผลต่อ Stat 1 แต้ม" } },
  "apt-3": { infographic: { type: "cards", banner: `ตัวอย่าง: ความถนัดระดับ B = +${aptitudePercent("B")}%`, items: [
    { icon: "track", accent: "orange", tag: "Track · Turf / Dirt", title: "ความเร่งต่อครั้ง", value: `+${aptitudePercent("B")}%`, text: "เพิ่มเป็นขั้นสุดท้ายและการลดโทษ Blocked" },
    { icon: "distance", accent: "blue", tag: "Distance · ระยะ", title: "Speed เพดาน และคะแนนรวมในเทิร์น", value: `+${aptitudePercent("B")}%`, text: "เพิ่ม Speed สำหรับเพดาน และเพิ่มคะแนนรวมในเทิร์นตามเปอร์เซ็นต์นี้" },
    { icon: "style", accent: "green", tag: "Style · สายวิ่ง", title: "Mana ที่ฟื้น และเกณฑ์ Wit Reroll", value: `+${aptitudePercent("B")}%`, text: "เพิ่มตามสายวิ่งที่เลือก ใช้เลือกตารางเต๋าด้วย" },
  ] } },
  "skill-effects": { infographic: { type: "rows", items: [
    { skillIcon: "velocity", accent: "green", tag: "Velocity", title: "เน้นเพิ่มคะแนนการวิ่ง", text: "กลุ่มใหญ่ที่สุด ส่วนใหญ่เพิ่มคะแนนของ Run และปรับช่วงค่าของเต๋า บางสกิลช่วยลดโทษ Blocked หรือเพิ่มขีดจำกัดความเร็วสูงสุดด้วย", list: [
      ["ผลรวมการวิ่ง", "บวกตรง ๆ เข้าคะแนนรวมของ Run"],
      ["โบนัสคะแนนทอย", "สะสมได้ และลดลง 1 เมื่อเริ่มเทิร์นใหม่"],
      ["Floor", "เพิ่มแต้มต่ำสุดที่ลูกเต๋าออกได้"],
      ["Cap", "เพิ่มแต้มสูงสุดที่ลูกเต๋าออกได้"],
    ] },
    { skillIcon: "acceleration", accent: "blue", tag: "Acceleration", title: "เน้นเร่งความเร็ว", text: "ทำให้ความเร็วปัจจุบันสูงขึ้น เต๋าจึงออกค่าสูงขึ้น บางใบเพิ่มจำนวนเต๋าด้วย", list: [
      ["ความเร็วปัจจุบัน", "ค่าความเร็วของสาวม้า ณ ตอนนี้ กำหนดค่าสูงสุดของเต๋า"],
      ["เร่งความเร็วขึ้น n ระดับ", "เร่งความเร็วเพิ่มอีก n ครั้งทันที"],
      ["d / kh", "เพิ่มจำนวนลูกเต๋าที่ทอย / จำนวนลูกที่เก็บสูงสุด"],
    ] },
    { skillIcon: "stamina", accent: "red", tag: "Recovery", title: "ฟื้น Stamina", text: "เติม Stamina ให้เพียงพอต่อการวิ่งจนจบ Race ฟื้นฟูเป็น % ของค่าสูงสุด ควรวางแผนจังหวะใช้ให้ดี" },
    { skillIcon: "Concentration_rare", accent: "orange", tag: "Concentration", title: "สกิลตอนออกตัว", text: "ใช้ในเทิร์น 1 เพิ่มโบนัสความเร็วและคะแนนรวมของการทอย" },
    { skillIcon: "lookup", accent: "green", tag: "Look Up", title: "ขยายระยะ In Pack", text: "ขยายระยะและเลนที่นับว่าอยู่ใกล้ เพื่อให้เข้า In Pack ได้ง่ายขึ้น" },
    { skillIcon: "navigation", accent: "blue", tag: "Navigation", title: "ย้ายเลนทันที", text: "ไปยังเลนที่จองไว้โดยไม่ต้องรอเทิร์นถัดไป" },
    { skillIcon: "DecreaseVelocity_rare", accent: "orange", tag: "Debuff", title: "กดดันคู่แข่ง", text: "Decrease Velocity, Reduce Stamina และ Blind ส่งผลกับคู่แข่งในเลนเดียวกัน", list: [
      ["ลดความเร็ว", "ลดความเร็วปัจจุบันของเป้าหมาย"],
      ["ลด Stamina / บังคับ Rush", "ทำให้เป้าหมายพลังหมดเร็วหรือต้อง Rush"],
      ["Blind", "ลดระยะ In Pack ของเป้าหมาย"],
    ] },
    { skillIcon: "passive", accent: "green", tag: "Passive", title: "ทำงานเอง", text: "ทำงานอัตโนมัติครั้งแรกที่ผ่านเงื่อนไขตอนเริ่มเทิร์น ส่วนใหญ่ปรับค่า Stats ระหว่างแข่ง แต่ยังต้องมี Mana" },
    { skillIcon: "UniqueVelocity", accent: "purple", tag: "Unique", title: "สกิลเฉพาะตัว", text: "รวมหลายผลในใบเดียว เช่น เพิ่มคะแนน ฟื้น Stamina และปรับ Stats" },
    { icon: "cooldown", accent: "blue", tag: "ระยะเวลา", title: "ผลอยู่นานแค่ไหน", text: "การ์ดสกิลบอกระยะเวลาของผลไว้ในวงเล็บ", list: [
      ["รอบนี้", "เฉพาะการทอยครั้งนี้"],
      ["เทิร์นนี้", "ตลอดเทิร์นปัจจุบัน"],
      ["เทิร์นหน้า", "มีผลกับเทิร์นถัดไป"],
    ] },
  ] } },
  "skill-4": { infographic: { type: "rows", items: [
    { icon: "ways", accent: "blue", tag: "ประเภทความสามารถ", title: "7 ความสามารถที่เลือกได้", text: "ผลต่อ 1 ระดับของแต่ละทาง", list: [
      ["เพิ่มคะแนนรวมในเทิร์น", `+${rules.zoneValue.flat}`],
      ["เพิ่มลูกเต๋า d / kh", `+${rules.zoneValue.add_dkh}`],
      ["เพิ่ม Floor / Cap", `+${rules.zoneValue.cap_floor}`],
      ["ฟื้น Stamina (ของค่าสูงสุด)", `${rules.zoneValue.self_heal_stamina}%`],
      ["เร่งความเร็วปัจจุบัน", `${rules.zoneValue.modify_current_speed} ครั้ง`],
      ["เพิ่มเพดานความเร็ว", `+${rules.zoneValue.race_speed}`],
      ["ลดโทษ Blocked", `${rules.zoneValue.reduce_block_penalty}%`],
    ] },
      { icon: "points", accent: "orange", tag: "Zone Piont", title: `มีแต้มให้เลือกอัพทั้งหมด ${rules.zonePoints} แต้ม`, text: `ทุกทางใช้ 1 แต้มต่อ 1 ระดับ แบ่งแต้มไปในทางเลือกที่ต้องการ ควรใช้ให้ครบทุกแต้ม และ Zone เป็นระบบแยกจากสกิล 4 ช่อง` },
  { icon: "limit", accent: "red", tag: "ข้อจำกัด", title: `สูงสุด ${rules.zoneMaxPerField} ระดับต่อทาง`, text: `ใส่ทางเดียวเกิน ${rules.zoneMaxPerField} ระดับไม่ได้ จึงต้องกระจายแต้มไปหลายทาง และใช้ Zone ได้เพียง 1 ครั้งต่อการแข่ง` },
    { icon: "condition", accent: "green", tag: "ใช้เมื่อไร", title: "ก่อน Run ของเทิร์นที่เลือก", text: "ผลด้านคะแนน เต๋า Floor / Cap และลดโทษ Blocked มีผลกับ Run ถัดไป ส่วนฟื้น Stamina เร่งความเร็ว และเพิ่มเพดานความเร็วเกิดผลทันที" },
    { icon: "route", accent: "orange", tag: "ตั้งที่ไหน", title: "หน้า Profile บนเว็บ", text: "กดไอคอนแก้ไขที่การ์ดโซนแล้วกระจายแต้ม ตั้งเสร็จก่อนเข้าห้องแข่ง ระหว่างแข่งดูตัวอย่างผลของ Zone ได้ด้วย /zone_preview" },
  ] } },
  "prep-1": { infographic: { type: "flow", banner: "ลำดับก่อนลงสนามจริง", items: [
    { icon: "route", accent: "blue", tag: "ขั้น 1", title: "ดูข้อมูลสนาม", text: "อ่านเส้นทาง เลน และ Stamina ที่ต้องใช้" },
    { icon: "stats", accent: "green", tag: "ขั้น 2", title: "จัด Stats และความถนัด", text: "ให้เข้ากับสนามและสายวิ่ง" },
    { icon: "skill", accent: "purple", tag: "ขั้น 3", title: "สกิลและ Zone", text: "ติดตั้งสกิล 4 ช่อง และ Build Zone" },
    { icon: "run", accent: "orange", tag: "ขั้น 4", title: "เข้าร่วมการแข่ง", text: "Join ห้องแข่งขัน แล้วเริ่มวิ่งทีละเทิร์น" },
  ] } },
  "rr-1": { infographic: { type: "flow", banner: "Reroll ปกติทำงานอย่างไร", items: [
    { icon: "run", accent: "orange", tag: "ขั้น 1", title: "กด Run", text: "ทอยเต๋าและได้ผลของเทิร์น" },
    { icon: "condition", accent: "blue", tag: "ขั้น 2", title: "ไม่พอใจผล กด Reroll", text: "ใช้ได้เมื่อยังเหลือสิทธิ์ ไม่ต้องมีเงื่อนไขอื่น" },
    { icon: "limit", accent: "red", tag: "ขั้น 3", title: "ผลใหม่แทนผลเดิม", text: "ระบบทอยใหม่จากสถานะเดิม ผลอาจดีขึ้นหรือแย่ลงก็ได้" },
    { icon: "cooldown", accent: "green", tag: "ขั้น 4", title: "สิทธิ์ลด 1", text: "เริ่มแข่งมี 2 ครั้ง ใช้แล้วลดทีละ 1 ตลอดทั้งสนาม" },
  ] }, facts: [
    { title: "จำนวนครั้ง", text: "เริ่มแข่งด้วย Reroll ปกติ 2 ครั้ง ใช้ได้ตลอดทั้งการแข่ง ไม่ได้รีเซ็ตทุกเทิร์น" },
    { title: "ผลใหม่แทนผลเดิม", text: "ผลใหม่อาจต่ำกว่าเดิมก็ได้ ต้องตัดสินใจก่อนกด" },
    { title: "เหมาะใช้เมื่อ", text: "ผลที่ได้ต่ำมาก และยังเหลือสิทธิ์ ไม่ควรกดเมื่อผลเดิมดีอยู่แล้ว เพราะไม่มีอะไรรับประกันว่าจะได้ดีกว่า" },
  ] },
  "rr-2": { widget: "wit-table" },
  "apt-1": { image: { src: stylesImage, alt: "สาวม้าหลายคนกำลังแข่งขัน", caption: "สนาม พื้น ระยะ และสายวิ่ง เลือกความถนัดที่ตรงกับสนาม" } },
  "route-1": { widget: "course-route" },
  "route-4": { factsAfterLab: true, facts: [
    { title: "ความสำคัญของเลนและการใช้ Stamina", text: "ในการวิ่งแต่ละเทิร์นจะมีการหัก Stamina ตามเลนปัจจุบันที่สาวม้าวิ่งอยู่ การเลือกเลนโดยคำนึงถึงแผนการวิ่งและ Stamina ที่มีจึงเป็นเรื่องสำคัญ" },
    { title: "ในเทิร์น 1 ใช้ Stamina เท่ากัน", text: "ในเทิร์นแรกของการแข่งขัน ทุกเลนใช้จะใช้ Stamina พื้นฐานเป็น 100 ก่อนคูณผลของเส้นทาง" },
  ] },
};

function applyExtras(course) {
  return course.map((chapter) => ({
    ...chapter,
    steps: chapter.steps.map((step) => ({ ...step, ...STEP_EXTRAS[step.id] })),
  }));
}

/* ---- chapters added in the v2 curriculum ---- */
function extraChapters() {
  const packRange = rules.packRange;
  const packLane = rules.packLaneTolerance;
  const scenarioQuestion = (sc) => {
    const others = sc.rivals;
    const inPack = others.some((rival) => Math.abs(rival.score - sc.you.score) <= packRange && Math.abs(rival.lane - sc.you.lane) <= packLane);
    const behind = others.filter((rival) => rival.score < sc.you.score).sort((left, right) => right.score - left.score)[0];
    const follower = behind ? `ผู้ตามใกล้สุดห่าง ${sc.you.score - behind.score} Score เลนต่างกัน ${Math.abs(behind.lane - sc.you.lane)}` : "ไม่มีผู้ตามอยู่ด้านหลัง";
    const rush = sc.rushUsed ? "ใช้ Rush ไปแล้ว" : `ยังไม่ได้ใช้ Rush (เพิ่มราว +${sc.rushGain} Score)`;
    return `คุณเป็นสาย ${sc.style} · Phase ${sc.phase} เทิร์น ${sc.turn}/${sc.totalTurns} · ตอนนี้เป็น ${inPack ? "In Pack" : "Off Pack"} · ${follower} · ${rush} · Stamina ${sc.staminaLabel} ควรทำอย่างไร`;
  };
  const SC1 = { style: "Pace", phase: 2, turn: 5, totalTurns: 12, rushUsed: false, rushGain: 15, staminaPercent: 70, staminaLabel: "เหลือพอ (70%)", you: { score: 120, lane: 3 }, rivals: [{ score: 92, lane: 4, style: "late" }, { score: 175, lane: 2, style: "front" }] };
  const SC2 = { style: "Front", phase: 3, turn: 7, totalTurns: 12, rushUsed: true, rushGain: 18, staminaPercent: 55, staminaLabel: "เหลือพอ (55%)", you: { score: 160, lane: 2 }, rivals: [{ score: 130, lane: 2, style: "pace" }, { score: 95, lane: 5, style: "end" }] };
  const SC3 = { style: "Late", phase: 3, turn: 8, totalTurns: 12, rushUsed: true, rushGain: 18, staminaPercent: 60, staminaLabel: "เหลือพอ (60%)", you: { score: 140, lane: 3 }, rivals: [{ score: 115, lane: 4, style: "end" }, { score: 200, lane: 1, style: "front" }] };
  const SC4 = { style: "End", phase: 4, turn: 11, totalTurns: 12, rushUsed: false, rushGain: 18, staminaPercent: 60, staminaLabel: "เหลือพอ (60%)", you: { score: 150, lane: 3 }, rivals: [{ score: 178, lane: 3, style: "late" }, { score: 184, lane: 4, style: "front" }, { score: 100, lane: 5, style: "pace" }] };
  const SC5 = { style: "Pace", phase: 2, turn: 5, totalTurns: 12, rushUsed: false, rushGain: 14, staminaTight: true, staminaPercent: 15, staminaLabel: "ตึง (พอจ่าย Run ถัดไปพอดี)", you: { score: 120, lane: 3 }, rivals: [{ score: 108, lane: 2, style: "front" }, { score: 70, lane: 5, style: "end" }] };
  return {
    firstRace: {
      id: "first-race",
      title: "เริ่มแข่งครั้งแรก",
      summary: "ดูภาพรวมของหนึ่งสนาม วงจรของเทิร์น และคำสั่งที่ต้องใช้ จบสนามแรกได้โดยไม่ต้องใช้สกิลหรือ Zone",
      icon: "flag",
      guide: "races",
      steps: [
        { id: "first-1", title: "ยินดีต้อนรับสู่สนามแข่ง", lines: [
          "ยินดีต้อนรับ ฉันเป็นผู้ช่วยฝึกสอนที่จะพาคุณเรียนรู้ไปทีละขั้นค่ะ ก่อนอื่นมาดูภาพใหญ่ของการแข่งขันในคอมมูนี้กัน",
          "การแข่งขันวิ่งแบบผลัดเทิร์นใน Discord ในแต่ละเทิร์นเมื่อคุณเริ่ม **Run** จะได้ Score เพิ่ม โดยใครมี {orange|Score สะสมสูงสุด}เมื่อสนามจบ คนนั้นก็จะเป็น{green|ผู้ชนะ}ค่ะ",
        ], image: { src: stylesImage, alt: "สาวม้าหลายคนกำลังแข่งขัน", caption: "ผู้ชนะคือคนที่มี Score สะสมสูงสุดเมื่อจบสนาม" },
          facts: [
            { title: "ชนะอย่างไร", text: "Score สะสมสูงสุดเมื่อจบสนามเป็นผู้ชนะ" },
            { title: "ผลัดเทิร์น", text: "ทุกคนวิ่งเทิร์นเดียวกันพร้อมกัน ระบบคิดจากสถานะตอนเริ่มเทิร์น ไม่ต้องกังวลว่าใครกดก่อน" },
            { title: "เริ่มได้เลย", text: "ครั้งแรกยังไม่ต้องใช้ Skill, Zone, Rush, Delay หรือ Reroll" },
          ] },
        { id: "first-2", title: "วงจรของหนึ่งสนาม", lines: [
          "หนึ่งสนามเริ่มจากล็อบบี้ ผู้เล่นกด **Join** แล้วเลือก**สไตล์การวิ่ง** เจ้าของห้องกด **Start** เมื่อทุกคนพร้อม",
          "จากนั้นระบบสุ่มลำดับออกตัวและเลนเริ่มต้น แล้วเข้าสู่เทิร์นที่ 1 ทุกเทิร์นวนซ้ำแบบเดียวกันจนจบสนาม",
        ], facts: [
          { title: "1 · Lobby", text: "กด Join แล้วเลือกสไตล์ Front, Pace, Late หรือ End" },
          { title: "2 · Start", text: "เจ้าของห้องกด Start ระบบสุ่มลำดับออกตัวและเลนเริ่มต้น" },
          { title: "3 · Run", text: "ใช้ /game run หนึ่งครั้งต่อเทิร์น แล้วดูผลการวิ่งของตัวเอง" },
          { title: "4 · ยืนยัน", text: "เมื่อทุกคน Run แล้วจะมีสรุปเทิร์น กดยืนยันเพื่อไปเทิร์นถัดไป" },
          { title: "5 · จบสนาม", text: "หลังเทิร์นสุดท้าย ระบบเรียง Score และประกาศผล" },
        ] },
        { id: "first-prep", title: "เตรียมตัวก่อนแข่งขัน", lines: [
          "ก่อนลงสนามจริง ต้องเตรียมตัวบน Website ให้เสร็จก่อน แล้วค่อยไป Join ห้องแข่งบน Discord",
          "ตอนนี้ดูภาพรวมก่อน ทุกขั้นจะมีบทเรียนให้ลองมือในบทถัดไป",
        ] },
        { id: "first-turn", title: "หนึ่งเทิร์นทำอะไรบ้าง", lines: [
          "หลังเริ่มแข่ง ทุกเทิร์นวนตามลำดับเดียวกัน ที่ต้องทำจริงมีแค่ {orange|Run} และยืนยันจบเทิร์น ส่วนที่เหลือเลือกใช้ตามสถานการณ์",
          "การแข่งจบเมื่อเล่นครบเทิร์นสุดท้ายของสนาม แล้วระบบเรียง {green|Score สะสม} ประกาศผู้ชนะ",
        ] },
        { id: "first-end", title: "จบสนามอย่างไร", lines: [
          "เมื่อเล่นครบเทิร์นสุดท้ายและทุกคนยืนยัน ระบบจะ{orange|จบการแข่ง}ให้เอง ไม่ต้องสั่งอะไรเพิ่ม",
          "ผู้ชนะคือคนที่มี {green|Score สะสมสูงสุด} ดูขั้นตอนตั้งแต่ปิดเทิร์นสุดท้ายจนปิดห้องด้านล่าง",
        ] },
        { id: "first-3", title: "คำสั่งที่ใช้บ่อย", lines: [
          "คำสั่งที่ต้องใช้จริงมีไม่มาก {orange|/game run} ใช้ทุกเทิร์น ส่วนที่เหลือเป็นตัวช่วย",
          "ถ้าไม่เปลี่ยนเลน เลนจะอยู่เหมือนเดิม และถ้าหมดเวลาแต่ทุกคน Run แล้ว ระบบจะไปต่อให้",
        ], facts: [
          { title: "/game run", text: "ทอยเต๋าเดินในเทิร์นนี้ ใช้หนึ่งครั้งต่อเทิร์น" },
          { title: "/game skill", text: "เปิดเมนูใช้สกิล (และ Zone) ก่อน Run ไม่ใช้ก็ได้" },
          { title: "/game lane", text: "เลือกเลน 1–6 สำหรับเทิร์นถัดไป ไม่ใช้ก็ได้" },
          { title: "/game unconfirmed", text: "ดูว่าใครยังไม่ Run หรือยังไม่ยืนยันในเทิร์นนี้" },
          { title: "/game roster", text: "ดูรายชื่อและลำดับผู้เข้าแข่งขันในห้อง" },
        ] },
        { id: "first-4", title: "Quiz: ทำอะไรในหนึ่งเทิร์น", lines: ["ลองทบทวนสิ่งที่ต้องทำขั้นต่ำในหนึ่งเทิร์น"],
          quiz: choice("first-q1", "ในหนึ่งเทิร์น สิ่งที่ต้องทำอย่างน้อยคืออะไร", [
            "ใช้ Skill, Zone และ Rush ให้ครบ", "ใช้ /game run แล้วกดยืนยันหลังสรุปเทิร์น", "เปลี่ยนเลนทุกเทิร์น", "รอให้ทุกคนอื่น Run ก่อน"], 1,
            "ขั้นต่ำคือ /game run หนึ่งครั้ง แล้วกดยืนยันเมื่อสรุปเทิร์นปรากฏ ส่วนเปลี่ยนเลน Skill, Zone, Rush, Delay และ Reroll เป็นทางเลือก") },
        { id: "first-5", title: "Quiz: ใครชนะ", lines: ["ข้อสุดท้ายของบทนี้"],
          quiz: choice("first-q2", "ใครเป็นผู้ชนะการแข่งขัน", [
            "คนที่ Score สะสมสูงสุดเมื่อจบสนาม", "คนที่กด Run ก่อนทุกเทิร์น", "คนที่อยู่เลน 1", "คนที่ใช้ Zone"], 0,
            "ผู้ชนะคือผู้ที่มี Score สะสมสูงสุดเมื่อสนามจบ ลำดับการกดและเลนไม่ได้ตัดสินผล") },
      ],
    },
    aptRanks: {
      id: "apt-rank", title: "ความถนัดมีกี่ระดับ", lines: [
        "ความถนัดมี 8 ระดับ เรียงจากต่ำไปสูงคือ G, F, E, D, C, B, A และ S",
        "ระดับ {orange|G} ไม่เพิ่มอะไรเลย แล้วทุกระดับที่สูงขึ้นจะเพิ่มอีก {green|5%} จนถึง {green|S} ที่เพิ่ม {green|35%} ตัวเลขนี้ใช้กับทั้ง Track, Distance และ Style",
      ],
    },
    statsSnapshot: {
      id: "stats-snap", title: "จัดค่าให้เสร็จก่อน Start", lines: [
        "สิ่งสำคัญก่อนลงสนามคือ ค่าสถานะและความถนัดในโปรไฟล์ถูก{orange|ถ่ายสำเนา}ไว้ตอนเริ่มแข่ง",
        "ดังนั้น{red|ปรับให้เสร็จก่อนกด Start} โดยเฉพาะสไตล์ ระยะ และพื้นสนามที่ตรงกับสนามที่จะแข่ง",
      ], facts: [
        { title: "ถ่ายสำเนาตอน Start", text: "Stat, Aptitude, สกิล และ Zone ที่ตั้งไว้ถูกบันทึกเมื่อเริ่มแข่ง" },
        { title: "ปรับก่อนเริ่ม", text: "เปลี่ยนหลังเริ่มแข่งแล้วจะไม่ส่งผลกับสนามนั้น" },
      ],
    },
    readTurn: {
      id: "read-turn",
      title: "Style การวิ่งและสถานะ In Pack Off Pack",
      summary: "อ่านคะแนนรวมในเทิร์น รู้จักสถานะ In Pack กับ Off Pack และดูว่าแต่ละ Style การวิ่งใช้ตารางเต๋าต่างกันอย่างไร",
      icon: "dice",
      guide: "running-styles",
      steps: [
        { id: "turn-1", title: "คะแนนรวมในเทิร์น ประกอบด้วยอะไร", lines: [
          "เมื่อคุณ Run ระบบทอยเต๋าตามตารางของสไตล์ แล้วบวกโบนัสจากค่าสถานะ ผลรวมที่ได้คือ {orange|คะแนนรวมในเทิร์น} ที่เพิ่มเข้า Score สะสม",
          "ลองดูการ์ดผลทอยจริงจากบอทด้านบน แล้วไล่อ่านทีละส่วนตามรายการด้านล่าง",
        ], facts: [
          { title: "มุมซ้าย: 3/5 · End · 167", text: "มุมบนคือ Phase / เทิร์น ตอนนี้อยู่ Phase 3 เทิร์นที่ 5 ถัดลงมาคือสายวิ่ง End และ Score สะสมตอนนี้ 167" },
          { title: "หัวสีเขียว: ความเร็วปัจจุบัน 16", text: "ตัวกำหนดค่าสูงสุดของเต๋าแต่ละลูก ยิ่งเร็วเต๋ายิ่งสูง" },
          { title: "บรรทัดที่สอง: ทางตรง / In Pack / lane 6", text: "เส้นทางของเทิร์นนี้ สถานะ In Pack หรือ Off Pack ที่เลือกตารางเต๋า และเลนที่วิ่งอยู่" },
          { title: "เลขขีดเส้นใต้: 8 , 6", text: "เต๋าที่ถูกเก็บมารวม ได้ 8 + 6 = 14" },
          { title: "แถวไอคอน: +10 +4 +7 +1", text: "โบนัสจาก Speed, Guts, Power และ Stamina ตามลำดับ รวม 22" },
          { title: "เลขใหญ่มุมขวาบน: 36", text: "คะแนนรวมในเทิร์น = เต๋า 14 + โบนัส 22 = 36" },
          { title: "ล่างซ้าย: 273 (-140)", text: "Stamina คงเหลือ 273 หลังจ่าย Stamina ของเลน 6 ทางตรงเทิร์นนี้ ซึ่งก็คือ 140" },
          { title: "ล่างขวา: Reroll คงเหลือ 2 และ 2", text: "สิทธิ์ Reroll ปกติเหลือ 2 ครั้ง (ไอคอนนาฬิกา) และ Wit Reroll เหลือ 2 ครั้ง (ไอคอนหมวก)" },
        ] },
        { id: "turn-2", title: "สถานะ In Pack กับ Off Pack", lines: [
          `ก่อน Run ระบบเช็กคู่แข่งจาก Score ตอนเริ่มเทิร์น ถ้าม้สาวม้าอยู่ห่างไม่เกิน ${packRange} คะแนน และเลนต่างกันไม่เกิน ${packLane} เลน คุณจะอยู่ในสถานะอยู่ในกลุ่ม {green|In Pack} ถ้าไม่มีใครเลย คุณจะอยู่ใน {blue|Off Pack} โดยสถานะนี้จะส่งผลต่อตารางลูกเต๋าที่ใช้ทอยของแต่ละสายการวิ่ง`,
          "ลองเลื่อน Score และเปลี่ยนเลนด้านล่าง กรอบเส้นประสีทองคือพื้นที่ที่ถ้ามีคู่แข่งอยู่ในนั้น คุณจะเป็น In Pack",
        ] },
        { id: "dice-1", title: "ลูกเต๋าและการเกาะกลุ่มของแต่ละสายไม่เหมือนกัน", lines: [
          "ลูกเต๋าที่ใช้ทอยไม่เหมือนกันทุกสาย และ {orange|เปลี่ยนตามสถานะ In Pack หรือ Off Pack} ด้วย",
          "จากการ์ดด้านบน บางสายเด่นตอนอยู่ใน In Pack บางสายเด่นตอน Off Pack และบางสายสลับตามช่วงของสนาม หน้าถัดไปจะเป็นตารางเต๋าจริงให้ลองทอย",
        ] },
        { id: "dice-table", title: "ตารางเต๋าทั้งหมด", lines: [
          "นี่คือตารางเต๋าทั้งหมดของระบบ ตารางเดียวกับที่คำสั่ง {orange|/dice_table} แสดงในเกม ตารางบนคือ {blue|Off Pack Roll} ตารางล่างคือ {orange|In Pack Roll} แต่ละแถวคือหนึ่งสายวิ่ง แต่ละคอลัมน์คือ Phase",
          "ตัวเลขอ่านเป็นรูป {orange|Nd khK} เช่น {orange|4d kh2} คือทอย 4 ลูก แล้วเก็บ 2 ลูกที่ค่าสูงสุดมารวมกัน ส่วน {orange|2d} คือรวมทุกลูก",
          "ลองแตะช่องในตาราง เพื่อเลือกสาย สถานะ และ Phase แล้วกด {orange|ทดสอบทอย} ระบบจะทอยตามกติกาของช่องที่เลือก หน้าถัดไปเราจะไล่อธิบายทีละสาย",
        ], widget: "dice-table" },
        { id: "dice-2", title: "สาย Front และ Pace", lines: [
          "แต่ละสายมีตารางเต๋าสองชุดตามสถานะ ชุด {orange|In Pack} (ขอบทอง) กับชุด {blue|Off Pack} (ขอบเทา) และเปลี่ยนไปตาม Phase",
          `**Front** ชอบวิ่งเดี่ยว ตั้งแต่ Phase 2 ตอน Off Pack ได้ ${D("Front", "White", 2)} และ ${D("Front", "White", 4)} ใน Phase 4 แต่ถ้า In Pack จะเหลือแค่ ${D("Front", "Gold", 2)} {red|ถูกไล่ทันแล้วตารางจะลดลงทันที} มีเพียง Phase 1 ที่ In Pack ดีกว่า (${D("Front", "Gold", 1)} ต่อ ${D("Front", "White", 1)})`,
          `**Pace** ชอบอยู่ในกลุ่มช่วงกลางเกม Phase 2–3 ตอน In Pack ได้ ${D("Pace", "Gold", 2)} เทียบกับ Off Pack ที่ได้แค่ ${D("Pace", "White", 2)} จึงควร{green|เกาะกลุ่มไว้} ส่วน Phase 1 (${D("Pace", "Gold", 1)}) และ Phase 4 (${D("Pace", "Gold", 4)}) ทั้งสองสถานะได้เท่ากัน`,
        ], widget: "dice-front-pace" },
        { id: "dice-3", title: "สาย Late และ End", lines: [
          `**Late** และ **End** เก็บแรงไว้ท้ายเกม สองสายนี้ Phase 1–2 ได้เต๋าน้อยมาก (1d ถึง ${D("Late", "Gold", 2)}) ไม่ว่าสถานะใด`,
          `Late ตอน Phase 3–4 ถ้า {orange|In Pack} จะได้ ${D("Late", "Gold", 3)} ทั้งสอง Phase เทียบกับ Off Pack ที่ได้ ${D("Late", "White", 3)} และ ${D("Late", "White", 4)}`,
          `End ใน Phase 3 ตอน Off Pack ดีกว่า (${D("End", "White", 3)} ต่อ ${D("End", "Gold", 3)}) แต่ Phase 4 กลับ {orange|In Pack ดีกว่า} (${D("End", "Gold", 4)} ต่อ ${D("End", "White", 4)}) สถานะที่ดีที่สุดจึงเปลี่ยนไปตามสายและ Phase`,
        ], widget: "dice-late-end" },
        { id: "dice-4", title: "Quiz: ตารางเต๋าตามสถานะ", lines: ["ลองใช้ตารางในหน้าที่ 4 เพื่อหาคำตอบดูสิ"],
          quiz: choice("dice-q1", `สาย Pace ใน Phase 2 ขณะ In Pack ใช้กติกาเต๋าใด`, [D("Pace", "White", 2), D("Pace", "Gold", 2), D("Pace", "Gold", 1), D("Front", "Gold", 1)], 1,
            `Pace ใน Phase 2 ตอน In Pack ใช้ ${D("Pace", "Gold", 2)} ส่วน ${D("Pace", "White", 2)} คือตอน Off Pack`) },
        { id: "dice-5", title: "Quiz: In Pack ดีกว่าเสมอไหม", lines: ["ข้อสุดท้ายเกี่ยวกับ In Pack และ Off Pack"],
          quiz: choice("dice-q2", "ข้อใดถูกต้องเกี่ยวกับสถานะ In Pack และ Off Pack", [
            "In Pack ได้เต๋าดีกว่า Off Pack เสมอทุกสายทุก Phase", `สาย Front ใน Phase 4 ตอน Off Pack ได้ ${D("Front", "White", 4)} ดีกว่าตอน In Pack ที่ได้ ${D("Front", "Gold", 4)}`, "In Pack และ Off Pack ไม่มีผลกับลูกเต๋า", "In Pack และ Off Pack มีผลเฉพาะ Phase 1"], 1,
            `ไม่เสมอไป Front ชอบ Off Pack ตั้งแต่ Phase 2 (${D("Front", "White", 4)} ต่อ ${D("Front", "Gold", 4)} ใน Phase 4) ส่วน Pace ชอบ In Pack ตารางจึงตัดสินว่าควรไล่กลุ่มหรือหนีเดี่ยว`) },
        { id: "turn-3", title: "Quiz: Off Pack", lines: ["ลองตัดสินสถานะจากสถานการณ์จริง"],
          quiz: choice("turn-q1", `คู่แข่งที่ใกล้ที่สุดห่างจากคุณ ${packRange + 15} Score คุณอยู่สถานะใด`, [
            "In Pack", "Off Pack", "ขึ้นกับเลน", "ขึ้นกับสไตล์"], 1,
            `In Pack ต้องมีคู่แข่งห่างไม่เกิน ${packRange} Score คู่แข่งที่ห่าง ${packRange + 15} จึงไกลเกิน คุณคือ Off Pack`) },
      ],
    },
    blockedRush: {
      id: "blocked-rush",
      title: "Draft, Blocked, Rush และ Delay",
      summary: "รู้จักผลของการวิ่งในเลนเดียวกับคู่แข่ง และแอ็กชันตอนสรุปเทิร์นที่ใช้จำนวนครั้งจำกัด",
      icon: "lane",
      guide: "lanes",
      steps: [
        { id: "br-1", title: "Draft: วิ่งตามเพื่อประหยัดแรง", lines: [
          "Draft จะเกินขึ้นเมื่อมีคู่แข่งนำหน้าคุณในเลนเดียวกันและอยู่ในระยะ In Pack การวิ่งตามหลังจะช่วยให้ใช้ Stamina ลดลง {green|10%} ในรอบนั้น",
          "จึงเป็นวิธีเก็บแรงอีกหนึ่งวิธีโดยที่ไม่ต้องเปลี่ยนเลนไปเลนที่ใช้ Stamina น้อยกว่า",
        ], widget: "draft-lab" },
        { id: "br-2", title: "Blocked: ถูกบังตอนแซง", lines: [
          "Blocked จะเกิดขึ้นเมื่อคะแนนรวมในเทิร์นนั้น ทำให้คุณวิ่งผ่านคู่แข่งที่อยู่ข้างหน้าในเลนเดียวกัน คุณจะถูกคิด{red|โทษ Blocked}ต่อคนที่วิ่งผ่านคนละ 10% ของผลรวมคะแนนในเทิร์นนั้น",
          "Power ช่วยลดโทษนี้ได้ค่าล่ะ 1 % โดยที่โทษสูงสุดถูกจำกัดไว้ไม่เกิน {red|20%}",
        ], facts: [
          { title: "โทษเมื่อถูก Blocked", text: "ต่อคู่แข่งหนึ่งคนที่วิ่งผ่านในเลนเดียวกันจะลดผลรวมคะแนนในเทิร์นนั้นลง 10%" },
          { title: "Power ช่วยลดผล Blocked", text: "ลดโทษ 1 จุดเปอร์เซ็นต์ต่อ Power 1 แต้มโดยการลดวิธีนี้จะไม่ต่ำกว่า 5%" },
          { title: "ขอบเขต", text: "โทษมากสุดจะไม่เกิน 20% และต่ำสุด 0%" },
        ], factsAfterLab: true, widget: "blocked-lab" },
        { id: "br-3", title: "Quiz: โทษ Blocked", lines: ["ลองคำนวณโทษจริง"],
          quiz: numeric("br-q1", "วิ่งผ่านคู่แข่ง 2 คนในเลนเดียวกัน และมี Power 5 โทษ Blocked กี่เปอร์เซ็นต์", blockedPenalty(2, 5), [5, 10, 20], 1,
            `10% × 2 = 20% แล้วหัก Power 5 ได้ ${blockedPenalty(2, 5)}%`, (value) => `${value}%`) },
        { id: "br-4", title: "Quiz: เพดานโทษ", lines: ["ข้อนี้ดูเพดานของโทษ"],
          quiz: numeric("br-q2", "วิ่งผ่านคู่แข่ง 3 คนในเลนเดียวกัน และมี Power 6 โทษ Blocked สุดท้ายกี่เปอร์เซ็นต์", blockedPenalty(3, 6), [6, 24, 30], 1,
            "10% × 3 = 30% หัก Power 6 ได้ 24% แต่โทษสูงสุดถูกจำกัดไว้ที่ 20% จึงเหลือ 20%", (value) => `${value}%`) },
        { id: "br-5", title: "Rush: เพิ่มคะแนนทันที", lines: [
          "Rush เป็น Action ที่ใช้ได้ในช่วงสรุปเทิร์น โดยจะ**เพิ่มคะแนนขึ้นทันที**เท่ากับความเร็วปัจจุบัน แลกกับ Stamina 5% ของค่าสูงสุด",
          "ใช้ได้เพียง {red|1 ครั้งต่อการแข่ง} ควรเก็บไว้ใช้ตอนที่คุ้มที่สุด กดดูทีละขั้นด้านล่างว่าสถานการณ์ไหนคุ้ม และสถานการณ์ไหนไม่ควรใช้",
        ], widget: "rush-lab" },
        { id: "br-6", title: "Quiz: Stamina ที่ต้องใช้เพื่อ Rush", lines: ["ลองคำนวณ Stamina ที่ต้องใช้ในการ Rush โดยใช้เลขต้นหารด้วย 20"],
          quiz: numeric("br-q3", "สาวม้าที่มี Stamina 6 มี Stamina สูงสุด 1,400 ใช้ Rush แล้วเสีย Stamina เท่าไร", rushStaminaCost(6), [14, 140, 700], 1,
            `5% ของ 1,400 = ${rushStaminaCost(6)}`) },
        { id: "br-7", title: "Delay: ชะลอตัวเพื่อกลับเข้ากลุ่ม", lines: [
          "Delay ใช้เมื่อมีผู้ตามหลังในเลนเดียวกันหรือเลนติดกัน ที่อยู่เลยระยะ In Pack ไปเล็กน้อย",
          "ผู้ใช้จะถอย Score เท่าที่จำเป็นเพื่อให้ระยะห่างเหลือเท่าระยะ In Pack ผู้ตามจึง{orange|กลับเข้ากลุ่ม} ไม่ใช่การผลักเขาไปข้างหน้า",
          "Delay ใช้ได้ใน{blue|ช่วงสรุปเทิร์น} หลังจาก Run แล้วและก่อนกดยืนยัน ใช้ได้ {red|1 ครั้งต่อเทิร์น} ต่างจาก Rush ที่ใช้ได้แค่ 1 ครั้งต่อการแข่ง กดดูทีละขั้นด้านล่างว่าเมื่อไรใช้ได้และเมื่อไรไม่ควรใช้",
        ], widget: "delay-lab" },
        { id: "br-8", title: "Quiz: จำนวนครั้งที่ใช้ได้", lines: ["คำตอบอยู่ในหน้าที่ 5 และ 7"],
          quiz: choice("br-q4", "ข้อใดถูกต้อง", [
            "Rush และ Delay ใช้ได้อย่างละ 1 ครั้งต่อการแข่ง", "Rush ใช้ได้ 1 ครั้งต่อการแข่ง ส่วน Delay ใช้ได้ 1 ครั้งต่อเทิร์น", "Rush ใช้ได้ 1 ครั้งต่อเทิร์น ส่วน Delay ใช้ได้ 1 ครั้งต่อการแข่ง", "ทั้งสองใช้ได้ไม่จำกัด"], 1,
            "Rush ใช้ได้ 1 ครั้งต่อการแข่ง ส่วน Delay ใช้ได้ 1 ครั้งต่อเทิร์น") },
        { id: "br-s1", title: "สถานการณ์ 1: สาย Pace", lines: ["ตอนสรุปเทิร์น ดูสถานการณ์ของสาย Pace แล้วตัดสินใจ"],
          quiz: { ...choice("br-sq1", scenarioQuestion(SC1), ["Rush", "Delay", "ไม่ทำอะไร"], 1,
            `Pace ใน Phase 2 ตอน In Pack ได้ ${D("Pace", "Gold", 2)} เทียบกับ Off Pack ที่ได้ ${D("Pace", "White", 2)} การ Delay ถอยแค่ 8 Score ก็ดึงผู้ตามเข้า In Pack ได้ ส่วน Rush ไม่ได้เปลี่ยนสถานะ`),
            visual: { scenario: SC1 } } },
        { id: "br-s2", title: "สถานการณ์ 2: สาย Front", lines: ["ต่อไปเป็นสาย Front ซึ่งเด่นคนละแบบกับ Pace"],
          quiz: { ...choice("br-sq2", scenarioQuestion(SC2), ["Rush", "Delay", "ไม่ทำอะไร"], 2,
            `Front ใน Phase 3 ตอน Off Pack ได้ ${D("Front", "White", 3)} แต่ตอน In Pack เหลือ ${D("Front", "Gold", 3)} การ Delay จะดึงผู้ตามเข้ามาแล้วทำให้เสียเปรียบ และ Rush ใช้ไปแล้ว จึงไม่ต้องทำอะไร`),
            visual: { scenario: SC2 } } },
        { id: "br-s3", title: "สถานการณ์ 3: สาย Late", lines: ["สาย Late เด่นช่วงท้ายเกมตอนอยู่ในกลุ่ม"],
          quiz: { ...choice("br-sq3", scenarioQuestion(SC3), ["Rush", "Delay", "ไม่ทำอะไร"], 1,
            `Late ใน Phase 3 ตอน In Pack ได้ ${D("Late", "Gold", 3)} ส่วน Off Pack ได้ ${D("Late", "White", 3)} การ Delay ถอยแค่ 5 Score เพื่อเข้า In Pack จึงคุ้ม`),
            visual: { scenario: SC3 } } },
        { id: "br-s4", title: "สถานการณ์ 4: สาย End", lines: ["สาย End ใกล้ช่วงปิดเกมแล้ว ลองดูว่า Rush ช่วยอะไรได้บ้าง"],
          quiz: { ...choice("br-sq4", scenarioQuestion(SC4), ["Rush", "Delay", "ไม่ทำอะไร"], 0,
            `End ใน Phase 4 ตอน In Pack ได้ ${D("End", "Gold", 4)} ดีกว่าตอน Off Pack ที่ได้ ${D("End", "White", 4)} Rush พุ่งคุณไปข้างหน้าเข้ากลุ่มได้ ส่วน Delay ใช้ไม่ได้เพราะไม่มีผู้ตามอยู่ใกล้พอ`),
            visual: { scenario: SC4 } } },
        { id: "br-s5", title: "สถานการณ์ 5: Stamina ตึง", lines: ["ข้อสุดท้าย สาย Pace อีกครั้ง แต่คราวนี้ดู Stamina ด้วย"],
          quiz: { ...choice("br-sq5", scenarioQuestion(SC5), ["Rush", "Delay", "ไม่ทำอะไร"], 2,
            `Pace ใน Phase 2 ตอน In Pack ได้ ${D("Pace", "Gold", 2)} ดีอยู่แล้ว ส่วน Rush เสีย Stamina 5% ของค่าสูงสุด ทำให้พลังไม่พอจ่าย Run ถัดไปและเกิด Fatigue จึงไม่ควรทำอะไร`),
            visual: { scenario: SC5 } } },
      ],
    },
    reroll: {
      id: "reroll",
      title: "Reroll และ Wit Reroll",
      summary: "ทอยคะแนนรวมในเทิร์น ใหม่เมื่อผลไม่ดี และรู้ว่า Wit Reroll ต่างจาก Reroll ปกติอย่างไร",
      icon: "reroll",
      guide: "stats-skills-zone",
      steps: [
        { id: "rr-1", title: "Reroll ปกติ", lines: [
          "หลัง Run ในรอบเทริ์นนั้นจะมีปุ่ม Reroll แสดงขึ้นด้านใต้ เมื่อกดระบบคำนวณผลใหม่จากสถานะ In Pack หรือ Off Pack เดิมของเทิร์นนั้น แล้วแทนที่คะแนนเดิมในเทิร์นนั้น",
          "ผู้เล่นเริ่มแข่งด้วย {orange|Reroll ปกติ 2 ครั้ง} ผลคะแนนใหม่{red|ไม่ได้ดีกว่าเดิมเสมอไป}",
        ], facts: [
          { title: "จำนวนครั้ง", text: "เริ่มแข่งด้วย Reroll ปกติ 2 ครั้ง" },
          { title: "ผลใหม่แทนผลเดิม", text: "ผลใหม่อาจต่ำกว่าเดิมก็ได้ ต้องตัดสินใจก่อนกด" },
        ] },
        { id: "rr-2", title: "Wit Reroll", lines: [
          "Wit Reroll เป็นอีกชุด 2 ครั้ง แยกจาก Reroll ปกติ รวมแล้วทอยใหม่ได้ 4 ครั้ง ใช้ได้เมื่อผลเต๋าพื้นฐานต่ำกว่า**เกณฑ์ของ Wit** สาวม้า และผลใหม่จะ{green|ดีกว่าผลเดิม}",
          "เกณฑ์คือ Wit × 25 แล้วคูณด้วย{orange|ความถนัด Style} (Aptitude) ของสายที่วิ่ง ค่า Wit ยิ่งสูงหรือความถนัดยิ่งสูง เกณฑ์ก็ยิ่งสูง จึงกดได้ง่ายขึ้น ลองกดเลือก Wit และระดับความถนัดในตารางด้านล่าง",
        ] },
        { id: "rr-lab", title: "ลองกด Reroll ทั้ง 2 แบบ", lines: [
          "ลองกด {orange|Run} เพื่อทอยครั้งแรก แล้วลองกดปุ่ม {orange|สุ่มใหม่} ดูว่าผลใหม่แทนผลเดิม และอาจต่ำลงได้",
          "ส่วน {green|Wit Reroll} จะกดได้เฉพาะตอนผลเต๋าพื้นฐานต่ำกว่าเกณฑ์ และผลใหม่จะดีกว่าเดิมเสมอ ลองทอยหลายรอบดูความต่าง",
        ], widget: "reroll-lab" },
        { id: "rr-3", title: "Quiz: Wit กับ Wit Reroll", lines: ["ข้อนี้ไม่ต้องคำนวณ แค่เทียบสองสาวม้า"],
          quiz: choice("rr-q1", "สาวม้า A มี Wit 8 และสาวม้า B มี Wit 4 (ความถนัดเท่ากัน) ใครใช้ Wit Reroll ได้ง่ายกว่า", [
            "สาวม้า A (Wit 8)", "สาวม้า B (Wit 4)", "ง่ายเท่ากัน", "ขึ้นกับ Stamina"], 0,
            "ค่า Wit ยิ่งสูง เกณฑ์ที่ผลเต๋าพื้นฐานต้องต่ำกว่าก็ยิ่งสูง จึงใช้ Wit Reroll ได้ง่ายขึ้น สาวม้า A จึงใช้ได้ง่ายกว่า") },
        { id: "rr-4", title: "Quiz: เมื่อไรใช้ Wit Reroll", lines: ["ข้อสุดท้ายของบทนี้"],
          quiz: choice("rr-q2", "Wit Reroll ใช้ได้เมื่อไร", [
            "ผลเต๋าพื้นฐานต่ำกว่าเกณฑ์ Wit ของสาวม้า", "ทุกเทิร์นโดยไม่จำกัด", "เมื่อ Stamina เต็ม", "ก่อนกด Run"], 0,
            "Wit Reroll ใช้ได้เมื่อผลเต๋าพื้นฐานต่ำกว่าเกณฑ์ Wit ของสาวม้า และมีสิทธิ์เหลือ") },
      ],
    },
    skillIntro: {
      id: "skill-intro", title: "สกิลคืออะไร", lines: [
        "{orange|สกิล}คือความสามารถที่ติดตั้งไว้ก่อนแข่ง มีให้ใช้ {orange|4 ช่อง} กดใช้ด้วย /game skill ก่อน Run ในจังหวะที่เหมาะสม เพื่อช่วยให้ได้คะแนนมากขึ้น รักษา Stamina หรือขัดขวางคู่แข่ง",
        "สกิลทุกอันมีส่วนประกอบเหมือนกัน แต่ต่างกันที่ผลและกลุ่มของมัน ดูไอคอนแต่ละแบบด้านล่างว่าทำอะไรได้บ้าง",
      ], widget: "skill-overview",
    },
    skillWeb: {
      id: "skill-web", title: "ลองติดตั้งสกิลแบบเว็บจริง", lines: [
        "ก่อนแข่ง คุณต้องติดตั้งสกิลลงช่อง 4 ช่องที่หน้า {orange|Skills} บนเว็บ คลิกการ์ดสกิลที่ต้องการ แล้วเลือก {orange|ใส่ในช่อง} ที่จะติดตั้ง",
        "ลองฝึกตรงนี้ได้เลย ที่นี่ไม่มีอะไรถูกบันทึกลงโปรไฟล์ ระหว่างแข่งในห้องใช้สกิลด้วย /game skill",
      ], widget: "skills-sandbox", quest: "quest-skill-web",
    },
    zoneWeb: {
      id: "zone-web", title: "ลองตั้ง Zone แบบเว็บจริง", lines: [
        "Zone ตั้งที่หน้า {orange|Profile} บนเว็บ กดไอคอนแก้ไขที่การ์ดโซน แล้วกระจายแต้ม 5 แต้มในหน้าต่างจัดการโซน จากนั้นกดบันทึก",
        "ลองฝึกตรงนี้ได้เลย ที่นี่ไม่มีอะไรถูกบันทึก ระหว่างแข่งดูตัวอย่างผลของ Zone ได้ด้วย /zone_preview",
      ], widget: "zone-sandbox", quest: "quest-zone-web",
    },
    practiceRace: {
      id: "practice-race",
      title: "ลองวิ่งสนามจริง (Pre-Race)",
      summary: "เตรียม Stats สกิล และ Zone แล้วลงแข่งสนาม Pre-Race (Mile 1,600 m) 8 เทิร์นกับ rookie 8 คน ใช้ข้อมูลฝึก ไม่กระทบโปรไฟล์",
      icon: "flag",
      guide: "races",
      steps: [
        { id: "pr-1", title: "ถึงเวลาลงสนาม", lines: [
          "ถึงเวลาลงสนามจริงแล้ว ครั้งนี้คุณจะวิ่งสนาม {orange|Pre-Race} 8 เทิร์น แข่งกับสาวม้า rookie 8 คนแบบเดียวกับห้อง Debut",
          "ที่นี่เป็นการฝึก ใช้ข้อมูลฝึกทั้งหมด {green|ไม่กระทบโปรไฟล์} ของคุณ เตรียม Stats สกิล และ Zone ให้พร้อม แล้วใช้ทุกอย่างที่เรียนมาแข่งทีละเทิร์น",
        ], image: { src: raceImageMap.Debut, alt: "สนาม Pre-Race", caption: "Pre-Race · Turf 1,600 m · 8 เทิร์น" },
          facts: [
            { title: "1 · เตรียมตัว", text: "เลือกสายวิ่ง จัด Stats สกิล 4 ช่อง และ Zone 5 แต้ม" },
            { title: "2 · ลงแข่ง", text: "หน้าเต็มจอ พิมพ์ /game run, /game skill และ /game lane เองเหมือนใน Discord" },
            { title: "3 · ชนะแล้วจบ", text: "ชนะอันดับ 1 แล้วกด “ยืนยันจบการสอน” เพื่อจบหลักสูตร" },
          ] },
        { id: "pr-review-prep", title: "ทบทวน: เตรียมตัวก่อนแข่งขัน", lines: [
          "ก่อนกดเริ่มแข่ง ลองย้อนดูลำดับการเตรียมตัวที่เรียนในบทที่ 1 อีกครั้ง คราวนี้ทุกขั้นเชื่อมกับบทที่ผ่านมาแล้ว",
          "ที่นี่ทำครบทุกขั้นในหน้าเดียว ใช้แต้ม Stats และ Zone ให้ครบก่อนเริ่มแข่ง",
        ] },
        { id: "pr-review-turn", title: "ทบทวน: หนึ่งเทิร์นในสนามจริง", lines: [
          "ในสนามจริงทุกเทิร์นวนตามลำดับเดียวกับบทที่ 1 แต่ตอนนี้คุณรู้เหตุผลของแต่ละขั้นแล้ว",
          "ไล่อ่านทีละกล่อง และดูบทที่อ้างถึงถ้าจำรายละเอียดไม่ได้ ช่อง Reroll, Rush และ Delay ใช้เมื่อคุ้มเท่านั้น",
        ] },
        { id: "pr-2", title: "เตรียมตัวและลงแข่ง", gate: "race-win", lines: [
          "เริ่มจากเตรียมตัวทั้ง 3 ส่วนเรียงลงมา คือ สายวิ่งและ Stats, สกิล และ Zone แล้วกดปุ่ม {orange|เริ่มแข่ง Pre-Race} มุมขวาล่าง ระบบจะพาไปหน้าแข่งเต็มจอ",
          "ในหน้าแข่งคุณต้อง{green|พิมพ์คำสั่งเอง} เช่น /game run ถ้าลืมคำสั่งกดปุ่ม {orange|ไกด์คำสั่ง} มุมบน และผู้ฝึกสอนจะคอยแนะนำเป็นช่วงๆ ชนะอันดับ 1 เมื่อไรก็กดยืนยันจบการสอนได้ ลองแข่งใหม่ได้ไม่จำกัด",
        ], widget: "practice-race" },
      ],
    },
    comboLab: {
      id: "combo-lab", title: "รวมสกิลและ Zone ให้แรงขึ้น", lines: [
        "ในเกมจริง ใช้สกิลได้{orange|มากกว่า 1 ตัวต่อเทิร์น} ตราบที่ผ่านเงื่อนไข มี Mana พอ และไม่อยู่ใน Cooldown แล้วใช้ Zone เพิ่มได้อีก 1 ครั้งต่อการแข่ง",
        "ผลแบบ {green|รอบนี้} ของทุกตัวจะ{orange|รวมกัน}ใน Run เดียว ทั้งแต้มบวก ลูกเต๋าที่เพิ่ม และขั้นต่ำ/สูงสุดของเต๋า ลองเปิดทีละตัวแล้วกด Run ดูลูกเต๋าและคะแนน เทียบกับค่าเฉลี่ยตอนไม่ใช้อะไรเลย",
      ], widget: "combo-lab",
    },
    comboQ1: {
      id: "combo-1", title: "Quiz: ใช้ได้กี่สกิลต่อเทิร์น", lines: ["ลองคิดเลขง่ายๆ จากการทดลองเมื่อครู่"],
      quiz: numeric("combo-q1", "สาวม้ามี Mana 130 สกิลแต่ละอันใช้ 60 Mana และเข้าเงื่อนไขทั้งหมด ในเทิร์นนี้เราจะใช้สกิลได้มากที่สุดกี่อัน", 2, [1, 3, 4], 1,
        "สกิลอันล่ะ 60 ใช้ 2 สกิลจะใช้ 120 Mana ทำให้เหลือ 10 ซึ่งไม่พอใช้สกิลเพิ่มอีกจึงใช้ได้แค่ 2 สกิล"),
    },
    skillScenarios: [
      { id: "sit-1", title: "สถานการณ์ 1: Stamina เหลือน้อย", lines: ["ดูสถานการณ์และสกิลที่ติดตั้งอยู่ ทุกสกิลในข้อนี้ใช้ได้ ลองเลือกว่าสกิลไหนช่วยแก้ปัญหาของสถานการณ์ได้ดีที่สุด"],
        quiz: skillPickQuiz("sit-q1", { style: "Pace", phase: 4, turn: 10, totalTurns: 12, path: 2, lastCorner: true, mana: 70, stamina: 15, group: "middle", cooldowns: {}, goal: "นี่คือโค้งสุดท้ายของสนาม Stamina เหลือน้อยมาก ต้องรักษาให้พอวิ่งจนจบสนาม" },
          ["vel_023", "vel_047", "vel_016", "rec_010"], "rec_010", {
            vel_023: "ตรงกับทางโค้งของเทิร์นนี้พอดีจึงน่าใช้ แต่เป็นสกิลเพิ่มคะแนน ไม่ช่วยเรื่อง Stamina ที่เหลือ 15% เสี่ยงเกิด Fatigue",
            vel_016: "เพิ่มแต้มลูกเต๋าได้ แต่ไม่ช่วยเรื่อง Stamina ที่เหลือ 15% เสี่ยงเกิด Fatigue",
            vel_047: "เพิ่มจำนวนลูกเต๋าและแต้มสูงสุดได้ แต่ไม่ช่วยเรื่อง Stamina ที่เหลือ 15% เสี่ยงเกิด Fatigue",
          }) },
      { id: "sit-2", title: "สถานการณ์ 2: เพิ่มคะแนนในเทิร์นโค้ง", lines: ["คราวนี้ Stamina ดีแล้ว และ Mana มากพอจะกดได้ 2 สกิลในเทิร์นเดียว ดูผลของสกิลแต่ละใบ แล้วตอบว่าจับคู่สกิลไหนได้คะแนนมากที่สุด"],
        quiz: skillPairQuiz("sit-q2", { style: "Late", phase: 3, turn: 8, totalTurns: 12, path: 2, mana: 120, stamina: 80, group: "middle", cooldowns: {}, goal: "ต้องการให้ Run เทิร์นนี้ได้คะแนนมากที่สุด (กดได้ 2 สกิลถ้า Mana พอ)" },
          ["acc_018", "vel_023", "vel_036", "rec_010"],
          [["vel_023", "vel_036"], ["acc_018", "rec_010"], ["vel_023", "rec_010"], ["acc_018", "vel_036"]], 0, {
            acc_018: "เร่งความเร็วปัจจุบัน 2 ระดับ ผลต่อคะแนนเทิร์นนี้น้อยกว่า Corner Adept และ Fearless",
            rec_010: "Stamina ยังเหลือ 80% ฟื้นเพิ่มแทบไม่ช่วยคะแนน และเสีย Mana ที่ควรเก็บไว้ใช้สกิลเพิ่มคะแนน",
          }, "Corner Adept เพิ่มผลรวม +20 และโบนัส +3 ส่วน Fearless เพิ่มแต้มสูงสุดและขั้นต่ำของลูกเต๋า 5 รวมกันได้คะแนนเพิ่มมากที่สุดและจ่าย Mana 120 พอดี ส่วนคู่ที่มี Corner Recovery เสีย Mana ไปกับการฟื้น Stamina ที่ยังไม่จำเป็น และคู่ที่มี Slick Surge ได้แค่เร่งความเร็ว 2 ระดับ") },
      { id: "sit-4", title: "สถานการณ์ 3: สกิลดีที่สุดติด Cooldown", lines: ["ข้อนี้สกิลที่เหมาะกับเส้นทางที่สุดเพิ่งถูกใช้ไป ดูว่าตอนนี้เหลือสกิลไหนที่ใช้ได้และดีที่สุด"],
        quiz: skillPickQuiz("sit-q4", { style: "Pace", phase: 3, turn: 9, totalTurns: 12, path: 2, mana: 130, stamina: 70, group: "middle", cooldowns: { vel_023: 7 }, goal: "ต้องการให้ Run เทิร์นนี้ได้คะแนนมากที่สุด" },
          ["vel_023", "vel_033", "rec_010", "rec_013"], "vel_033", {
            rec_010: "ฟื้น Stamina ได้ แต่ Stamina ยังเหลือ 70% ไม่ช่วยคะแนนเทิร์นนี้",
            rec_013: "Stamina ยังเหลือ 70% ฟื้นเพิ่มไม่ช่วยคะแนน",
          }) },
      { id: "sit-3", title: "สถานการณ์ 4: เลือก Zone ในเทิร์นสุดท้าย", lines: ["นี่คือเทิร์นสุดท้ายของการแข่ง ระบบให้ดูสาย ความเร็วปัจจุบัน ลูกเต๋า และสกิลที่ใช้ไปแล้วในเทิร์นนี้ ลองตัดสินว่าจะประกอบ Zone แบบไหนให้คะแนนรวมในเทิร์นเพิ่มมากที่สุด คำตอบมาจากการจำลองด้วยระบบเดียวกับสนามฝึก"],
        quiz: zoneBuildQuiz("sit-q3", { style: "End", stats: { speed: 8, stamina: 4, power: 6, gut: 3, wit: 4 }, usedSkillIds: ["vel_024", "vel_016"], speed: 28 }, [
          { flat: 3, add_dkh: 2 },
          { add_dkh: 3, cap_floor: 2 },
          { cap_floor: 3, flat: 2 },
          { modify_current_speed: 3, flat: 2 },
        ]) },
    ],
    speedSteps: [
      { id: "speed-1", title: "ความเร็วปัจจุบันของสาวม้า", lines: [
        "ก่อนไปอ่านผลทอย ต้องรู้จัก {blue|ความเร็วปัจจุบัน} ก่อน เพราะมันกำหนดว่า{orange|เต๋าแต่ละลูกมีค่าสูงสุดเท่าไร} ยิ่งเร็วเต๋ายิ่งสูง",
        "ความเร็วเริ่มต้นมาจากสายวิ่ง บวก 0.5 ต่อ Speed 1 แต้ม และเพิ่มได้ไม่เกิน{red|เพดาน}ของ Phase ที่อยู่ ค่าสูงสุดของเต๋าเท่ากับความเร็วปัจจุบัน ส่วนค่าต่ำสุดคือ 1 ใน 4 ของค่าสูงสุด",
      ], infographic: { type: "cards", banner: "ยิ่งเร็ว เต๋ายิ่งสูง", items: [
        { icon: "speed", accent: "blue", tag: "1 · ออกตัว", title: "เริ่มจากค่าของสายวิ่ง", value: `${rules.maxSpeedPhase.Pace.start} หรือ ${rules.maxSpeedPhase.Late.start}`, text: `Front/Pace เริ่ม ${rules.maxSpeedPhase.Pace.start} · Late/End เริ่ม ${rules.maxSpeedPhase.Late.start} แล้วบวกเพิ่มตาม Speed ของคุณ` },
        { icon: "limit", accent: "red", tag: "2 · เพดาน", title: "เร็วขึ้นได้แค่ระดับหนึ่ง", value: "ท้ายเกมสูงกว่า", text: "ใกล้ท้ายเกมเพดานยิ่งสูง และ Speed ของคุณช่วยยกเพดานให้" },
        { icon: "run", accent: "orange", tag: "3 · เต๋า", title: "ความเร็ว = ค่าสูงสุดของเต๋า", value: "เช่น 22 → 5–22", text: "ค่าต่ำสุดของเต๋าคือ ¼ ของค่าสูงสุด" },
      ] } },
      { id: "speed-card", title: "ดูความเร็วปัจจุบันจากการ์ดผลทอย", lines: [
        "ความเร็วปัจจุบันแสดงอยู่บนการ์ดผลทอยทุกครั้ง ดูที่หัวข้อตัวใหญ่สีเขียวด้านบน ในตัวอย่างคือ {blue|ความเร็วปัจจุบัน 16}",
        "เต๋าแต่ละลูกจึงออกได้ตั้งแต่ {orange|4 ถึง 16} (ต่ำสุดคือ 1 ใน 4 ของ 16) ในการ์ดทอยได้ 8 กับ 6 ซึ่งอยู่ในช่วงนี้พอดี ส่วนโบนัสด้านล่างถูกบวกเพิ่มทีหลัง",
      ] },
      { id: "speed-2", title: "ค่าเร่งความเร่ง", lines: [
        "ความเร็วของสาวม้าไม่ได้เท่าเดิมทั้งเกม ทุกเทิร์นจะ{blue|เร่ง}ความเร็วขึ้นตาม{orange|ค่าเร่งความเร่ง} ซึ่งมาจากค่า Power ของคุณ (ยิ่ง Power สูงยิ่งเร่งไว) และแต่ละสายจะอัตราเร่งแตกต่างกันในแต่ละ Phase",
        "ลองปรับค่า Speed และ Power ในกราฟด่านบน ดูว่าความเร็วและช่วงของเต๋าเปลี่ยนอย่างไร สังเกตเนินขึ้นที่ลดความเร็ว 5% และลองเทียบ Power ต่ำกับสูง",
      ], facts: [
        { title: "สกิลและ Zone ที่เร่งความเร็วปัจจุบัน", text: "เหมือนเร่งความเร็วเพิ่มอีก 1 ครั้งทันที ตามจำนวนระดับของสกิลหรือ Zone" },
        { title: "ความถนัดสนาม (Track)", text: "คูณค่าเร่งเป็นขั้นสุดท้าย ส่วน Speed เป็นตัวยกเพดานและความเร็วเริ่มต้น" },
      ], factsAfterLab: true, widget: "speed-lab" },
      { id: "speed-3", title: "Quiz: อะไรทำให้เร่งเร็วขึ้น", lines: ["ลองทบทวนจากกราฟเมื่อครู่ในหน้าที่ 3"],
        quiz: choice("speed-q1", "ค่าสถานะไหนมีผลต่อความเร็วปัจจุบันที่จะเพิ่มขึ้นในแต่ละเทิร์น", ["Speed", "Stamina", "Power", "Wit"], 2,
          "Power เป็นตัวกำหนดค่าเร่งต่อเทิร์น (ค่าเร่ง = 0.6 + ค่าสายวิ่งตาม Phase × Power × 2) ส่วน Speed ยกความเร็วเริ่มต้นและเพดาน ไม่ได้เร่งเอง") },
      { id: "speed-4", title: "Quiz: ช่วงของเต๋า", lines: ["ข้อสุดท้ายของเรื่องความเร็ว สามารถกลับไปดูในหน้าที่ 1 ได้"],
        quiz: choice("speed-q2", "ความเร็วปัจจุบัน 22 เต๋าแต่ละลูกมีค่าตั้งแต่เท่าไรถึงเท่าไร (ยังไม่รวมโบนัสอื่น)", ["1–22", "5–22", "11–22", "5–25"], 1,
          "ค่าสูงสุดเท่ากับความเร็วปัจจุบัน 22 และค่าต่ำสุดคือ 1 ใน 4 ของค่าสูงสุด ปัดลง = 5") },
    ],
    prepStrategy: {
      id: "prep-strategy", title: "แนวทางตัดสินใจในสนาม", lines: [
        "ก่อนไปสอบรวม ลองดูแนวทางตัดสินใจที่ใช้ได้จริง ฉันสรุปไว้เป็นข้อ ๆ ด้านล่าง",
      ], facts: [
        { title: "เลือกสไตล์ที่ถนัดสูง", text: "ดูตาราง In Pack และ Off Pack ก่อนตัดสินใจว่าจะไล่กลุ่มหรือหนีเดี่ยว" },
        { title: "Stamina ต่ำ", text: "พิจารณาเลนในหรือเกาะ Draft แทนการใช้เลนนอก" },
        { title: "ระวัง Blocked", text: "อย่าเปลี่ยนเข้าเลนเดียวกับคู่แข่งที่อยู่หน้า ถ้าผลของคุณมีแนวโน้มวิ่งผ่าน" },
        { title: "เก็บของดีไว้ถูกจังหวะ", text: "เก็บ Zone และสกิลไว้ใช้ใน Phase ที่สไตล์ของคุณเด่นหรือช่วงท้าย" },
        { title: "Rush และ Delay", text: "ใช้ Rush เพิ่ม Score ทันที หรือใช้ Delay ดึงผู้ตามเข้ากลุ่มตามจังหวะที่ต้องการ" },
      ],
    },
  };
}
