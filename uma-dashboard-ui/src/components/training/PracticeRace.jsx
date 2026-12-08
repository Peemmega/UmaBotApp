import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, RotateCcw } from "lucide-react";
import rules from "../../data/systemGuideRules.json";
import { statMeta } from "../../data/statMeta";
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { RUNNING_STYLES } from "../../data/systemGuide";
import { PATH_INFO } from "../../data/trainingCourse";
import RacePositionTrack from "../RacePositionTrack";
import { useTrainingAvatar } from "./TrainingAvatar";
import * as E from "../../utils/practiceRace";
import { PRACTICE_RECOMMENDATIONS } from "../../data/practiceRecommendations";
import { getSkillIcon } from "../../utils/getSkillIcon";
import RealSkillCard from "./RealSkillCard";
import { describeRaceEffect } from "../../utils/raceEffects";
import StatOverview from "../StatOverview";
import statsPointIcon from "../../assets/icons/statsPoint.webp";
import alarmIcon from "../../assets/icons/AlarmClock.webp";
import skillPointIcon from "../../assets/icons/skillPoint.webp";
import horseshoeIcon from "../../assets/icons/horseshoe.webp";
import botIcon from "../../assets/icons/uma-icon.webp";
import "../../styles/raceReplayPage.css";
import "../../styles/profilePage.css";
import coachImage from "../../assets/training/trainer_advice.webp";

/* Final lesson: a full practice race on the bot's Pre-Race track against the four rookie mobs.
   Everything runs locally with the engine in utils/practiceRace.js. Nothing is sent to or read from the server. */

const LANES = [1, 2, 3, 4, 5, 6];
const STAT_KEYS = ["speed", "stamina", "power", "gut", "wit"];
const STAT_LABELS = { speed: "Speed", stamina: "Stamina", power: "Power", gut: "Guts", wit: "Wit" };
const ZONE_ROWS = [
  ["flat", "เพิ่มแต้มผลรวม (+20 ต่อระดับ)"],
  ["add_dkh", "เพิ่มจำนวนลูกเต๋า d/kh"],
  ["cap_floor", "เพิ่มค่าทอยลูกเต๋าขั้นต่ำและสูงสุด (+3)"],
  ["self_heal_stamina", "ฟื้นฟู Stamina (+10% ต่อระดับ)"],
  ["modify_current_speed", "เพิ่มอัตราเร่ง"],
  ["race_speed", "เพิ่มเพดานความเร็วสูงสุด (+2)"],
  ["reduce_block_penalty", "ลดโทษ Blocked (10% ต่อระดับ)"],
];
const EMPTY_ZONE = Object.fromEntries(ZONE_ROWS.map(([key]) => [key, 0]));
const MAX_STAT = rules.maxCoreStats.main;
const mobImage = (key) => `${import.meta.env.BASE_URL}mobs/${key}.webp`;
const laneY = (lane) => 12 + (lane - 1) * 15;
const packText = (color) => (color === "Gold" ? "In Pack" : "Off Pack");
const PATH_NAMES = { 1: "ทางตรง", 2: "ทางโค้ง", 3: "เนินขึ้น", 4: "เนินลง" };
const GROUP_NAMES = { front: "กลุ่มหน้า", middle: "กลุ่มกลาง", back: "กลุ่มหลัง" };
function triggerText(trigger) {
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
function effectText(skill) {
  return skill.effects.map((effect) => { try { return describeRaceEffect(effect); } catch { return null; } }).filter(Boolean);
}
const sumValues = (object) => Object.values(object).reduce((total, value) => total + value, 0);
const baseStats = () => ({ speed: 1, stamina: 1, power: 1, gut: 1, wit: 1 });

/* ------------------------------ course briefing ------------------------------ */
const PATH_STAMINA_MULTIPLIER = { 1: 1, 2: 1, 3: 2, 4: 0 };
const COURSE_PATH = E.PRACTICE_TRACK.path;

// Lane stamina over the whole route: turn 1 always uses base 100, then lane base x path multiplier (uphill x2, downhill free).
function routeDrain(lane) {
  return COURSE_PATH.reduce((total, pathType, index) => total + (index === 0 ? 100 : rules.laneCosts[lane] * PATH_STAMINA_MULTIPLIER[pathType]), 0);
}
const staminaStatFor = (drain) => Math.max(1, Math.ceil(drain / 100) - 8);

function CourseStrip({ current = null }) {
  const total = COURSE_PATH.length;
  const phases = [1, 2, 3, 4].map((phase) => ({
    phase,
    turns: COURSE_PATH.map((pathType, index) => ({ pathType, turn: index + 1 })).filter((item) => E.phaseOf(item.turn, total) === phase),
  }));
  return <div className="training-route-strip" role="list" aria-label="เส้นทางแต่ละเทิร์นของสนามฝึก">
    {phases.map(({ phase, turns }) => <div className="training-route-phase" role="listitem" key={phase}>
      <b>Phase {phase}</b>
      <div>
        {turns.map(({ pathType, turn }) => <span key={turn} className={`training-route-turn${current === turn ? " is-highlight" : ""}`} title={`เทิร์น ${turn}: ${PATH_INFO[pathType].label}`}>
          <img src={RACE_PATH_ICONS[pathType]} alt={PATH_INFO[pathType].label} /><small>{turn}</small><em>{PATH_INFO[pathType].label}</em>
        </span>)}
      </div>
    </div>)}
  </div>;
}

const FOCUS = [
  { key: "speed", stars: 3, why: "ได้ผลทุกเทิร์น: คะแนน +2 ต่อแต้ม และยกเพดานความเร็วกับเต๋า" },
  { key: "power", stars: 2, why: `เนินขึ้นเทิร์น ${COURSE_PATH.indexOf(3) + 1} คูณโบนัส Power ×3 และ Power ช่วยความเร่งกับลดโทษ Blocked` },
  { key: "wit", stars: 2, why: `โค้ง (เทิร์น ${COURSE_PATH.indexOf(2) + 1}) และเนินลง (เทิร์น ${COURSE_PATH.indexOf(4) + 1}) ยกเพดาน/ขั้นต่ำเต๋าเท่า Wit และ Wit ให้ Mana สำหรับสกิล` },
  { key: "stamina", stars: 1, why: "สนามสั้นใช้พลังไม่มาก ดูตัวเลขด้านล่างว่าพอสำหรับเลนที่จะวิ่งหรือยัง" },
  { key: "gut", stars: 1, why: `ได้ผลเฉพาะ Phase 3–4 (เทิร์น ${COURSE_PATH.length / 2 + 1}–${COURSE_PATH.length}) แต้มละ +1 และลดต้นทุน Stamina ตอน In Pack` },
];

function CourseBriefing({ stamina }) {
  const counts = [1, 2, 3, 4].map((type) => [type, COURSE_PATH.filter((item) => item === type).length]);
  const inner = routeDrain(2);
  const outer = routeDrain(6);
  const owned = E.maxStaminaOf(stamina);
  return <section className="tf-pr-brief" aria-label="ข้อมูลสนาม">
    <div className="tf-scenario-chips">
      <span className="training-tag is-track">{E.PRACTICE_TRACK.surface}</span>
      <span className="training-tag is-distance">Mile · {E.PRACTICE_TRACK.distanceM.toLocaleString("en-US")} m</span>
      <span className="training-tag is-turns">{COURSE_PATH.length} เทิร์น · Phase ละ {COURSE_PATH.length / 4} เทิร์น</span>
      {counts.map(([type, count]) => <span className="training-tag is-gray" key={type}>{PATH_INFO[type].label} ×{count}</span>)}
    </div>
    <CourseStrip />
    <div className="tf-pr-focus">
      <h5>แนะนำให้โฟกัสค่าไหนในสนามนี้</h5>
      <ol>
        {FOCUS.map((item) => {
          const stat = statMeta.find((entry) => entry.key === item.key);
          return <li key={item.key} style={{ "--tf-stat": stat.color, "--tf-stat-soft": stat.soft }}>
            <img src={stat.icon} alt="" /><b>{STAT_LABELS[item.key]}</b><span className="tf-pr-stars" aria-label={`ความสำคัญ ${item.stars} จาก 3`}>{"★".repeat(item.stars)}{"☆".repeat(3 - item.stars)}</span><p>{item.why}</p>
          </li>;
        })}
      </ol>
      <p className="training-muted-line">พลังที่ใช้ทั้งสนาม (ยังไม่รวม Draft): เลน 2 ≈ {inner.toLocaleString("en-US")} · เลน 6 ≈ {outer.toLocaleString("en-US")} ต้อง Stamina อย่างน้อย {staminaStatFor(inner)} และ {staminaStatFor(outer)} ตามลำดับ (ตอนนี้คุณมี {owned.toLocaleString("en-US")}) เทิร์น 1 ทุกเลนใช้ฐาน 100 และเนินขึ้นเทิร์น {COURSE_PATH.indexOf(3) + 1} กินพลังเป็น 2 เท่า</p>
    </div>
  </section>;
}

const PINNED_SKILL = "vel_016"; // Homestretch Haste: no style requirement and triggers every race (Last Spurt), so it carries the recommended tag for every style

/* ------------------------------ preparation ------------------------------ */
function Prep({ plan, setPlan }) {
  const statPointsUsed = sumValues(plan.stats) - STAT_KEYS.length;
  const statPointsLeft = E.PRACTICE_STAT_POOL - statPointsUsed;
  const zonePointsLeft = rules.zonePoints - sumValues(plan.zone);
  const styleInfo = RUNNING_STYLES.find((item) => item.id === plan.style);
  const rec = PRACTICE_RECOMMENDATIONS[plan.style];
  const allSkills = E.skillsForStyle(plan.style);
  const recommendedIds = new Set([...rec.recommended, PINNED_SKILL]);
  const sortedSkills = [...allSkills].sort((left, right) => Number(recommendedIds.has(right.id)) - Number(recommendedIds.has(left.id)));
  const checks = [
    [statPointsLeft === 0, `ใช้ Stats Points ครบ ${E.PRACTICE_STAT_POOL} แต้ม (${statPointsUsed}/${E.PRACTICE_STAT_POOL})`],
    [plan.skills.length === 4, `เลือกสกิลครบ 4 ช่อง (${plan.skills.length}/4)`],
    [zonePointsLeft === 0, `ใช้ Zone pt ครบ ${rules.zonePoints} แต้ม (${rules.zonePoints - zonePointsLeft}/${rules.zonePoints})`],
  ];
  // Same rule as the real editor: clamp to 1..max and to the points still available.
  const setStat = (key, raw) => setPlan((current) => {
    const have = current.stats[key];
    const left = E.PRACTICE_STAT_POOL - (sumValues(current.stats) - STAT_KEYS.length);
    const next = Math.max(1, Math.min(Number(raw) || 1, MAX_STAT, have + left));
    if (next === have) return current;
    return { ...current, stats: { ...current.stats, [key]: next } };
  });
  const toggleSkill = (id) => setPlan((current) => {
    if (current.skills.includes(id)) return { ...current, skills: current.skills.filter((item) => item !== id) };
    if (current.skills.length >= 4) return current;
    return { ...current, skills: [...current.skills, id] };
  });
  const setZone = (key, amount) => setPlan((current) => {
    const next = current.zone[key] + amount;
    if (next < 0 || next > rules.zoneMaxPerField) return current;
    if (amount > 0 && sumValues(current.zone) >= rules.zonePoints) return current;
    return { ...current, zone: { ...current.zone, [key]: next } };
  });

  return <div className="tf-pr">
    <CourseBriefing stamina={plan.stats.stamina} />

    <section className="tf-pr-section" aria-labelledby="pr-sec-stats">
      <h4 id="pr-sec-stats">1 · สายวิ่งและ Stats</h4>
      <div className="tf-pr-styles" role="radiogroup" aria-label="เลือกสายวิ่ง">
        {RUNNING_STYLES.map((item) => <button type="button" role="radio" aria-checked={plan.style === item.id} key={item.id} className={plan.style === item.id ? "is-selected" : ""} style={{ "--tf-style": item.color }} onClick={() => setPlan((current) => ({ ...current, style: item.id, skills: current.skills.filter((id) => E.skillsForStyle(item.id).some((skill) => skill.id === id)) }))}>
          <img src={mobImage(`rookie_${item.id.toLowerCase()}`)} alt="" /><b>{item.name}</b><small>{item.thai}</small>
        </button>)}
      </div>
      <p className="training-muted-line">{styleInfo.summary}</p>
      <div className="edit-points-badge" aria-live="polite">
        <img src={statsPointIcon} alt="" />
        <span className="edit-points-text"><small>Stats Points คงเหลือ</small><strong>{statPointsLeft}</strong></span>
        <span className="edit-points-total">/ {E.PRACTICE_STAT_POOL}</span>
      </div>
      <div className="edit-stats-body">
        <div className="edit-stats-preview"><StatOverview values={plan.stats} /></div>
        <div className="edit-stats-list">
          {statMeta.map(({ key, label, icon, soft, color, effects }) => {
            const value = plan.stats[key];
            return <div className="edit-stat-row" key={key} data-stat={key}>
              <span className="stat-overview-icon" style={{ background: soft }}><img src={icon} alt="" /></span>
              <div className="edit-stat-label">{label}</div>
              <ul className="edit-stat-effects">{effects(value).map((line) => <li key={line}>{line}</li>)}</ul>
              <div className="edit-stat-controls">
                <input type="range" className="stat-slider" style={{ "--pct": `${MAX_STAT > 1 ? ((value - 1) / (MAX_STAT - 1)) * 100 : 0}%`, "--stat-color": color }}
                  min={1} max={MAX_STAT} step={1} value={value} aria-label={`${label} ${value}`} onChange={(event) => setStat(key, event.target.value)} />
                <div className="stat-value">{value}</div>
              </div>
            </div>;
          })}
        </div>
      </div>
      <p className="training-muted-line">Stamina สูงสุด {E.maxStaminaOf(plan.stats.stamina).toLocaleString("en-US")} · Mana เริ่มต้น {E.manaStart(plan.stats.wit)} · เกณฑ์ Wit Reroll {E.witRequirement(rules, plan.stats.wit)} · ความถนัดทุกอย่างเป็นระดับต่ำสุด (ไม่มีโบนัส)</p>
    </section>

    <section className="tf-pr-section" aria-labelledby="pr-sec-skills">
      <h4 id="pr-sec-skills">2 · สกิล</h4>
      <p className="training-muted-line">สกิลระดับ common จริงจากระบบ ที่ใช้ได้ในสนาม Pre-Race (Turf · Mile) และตรงกับสาย {plan.style} คลิกการ์ดเพื่อเลือก สูงสุด 4 ช่อง ({plan.skills.length}/4) ใช้ก่อน Run ต้องผ่านเงื่อนไขของสกิล มี Mana พอ และไม่อยู่ใน Cooldown (Cooldown ส่วนใหญ่ยาวกว่าสนาม จึงใช้ได้ราวครั้งเดียวต่อการแข่ง) · ★ แนะนำ = ชุดที่ให้คะแนนเฉลี่ยสูงสุดจากการจำลอง 300 สนามต่อสาย</p>
      <div className="skills-grid tf-pr-skillgrid">
        {sortedSkills.map((skill) => {
          const stats = rec.solo[skill.id];
          return <RealSkillCard key={skill.id} skill={skill} triggerText={triggerText(skill.trigger)} effects={effectText(skill)}
            selected={plan.skills.includes(skill.id)} disabled={!plan.skills.includes(skill.id) && plan.skills.length >= 4}
            badge={recommendedIds.has(skill.id) ? "★ แนะนำ" : null} title={stats ? `จำลอง: +${stats.gain} คะแนนเฉลี่ย · ใช้ได้ ${stats.fire}% ของสนาม` : undefined}
            onClick={() => toggleSkill(skill.id)} />;
        })}
      </div>
    </section>

    <section className="tf-pr-section" aria-labelledby="pr-sec-zone">
      <h4 id="pr-sec-zone">3 · Zone</h4>
      <div className="edit-points-badge" aria-live="polite">
        <span className="edit-points-text"><small>Zone pt คงเหลือ</small><strong>{zonePointsLeft}</strong></span>
        <span className="edit-points-total">/ {rules.zonePoints}</span>
      </div>
      <section className="zone-modal-effects" aria-label="ปรับผลของโซน">
        {ZONE_ROWS.map(([key, label]) => <div className="zone-effect-row" key={key}>
          <div className="zone-effect-label">{label}</div>
          <div className="zone-effect-pips" aria-hidden="true">{Array.from({ length: rules.zoneMaxPerField }, (_, index) => <i key={index} className={index < plan.zone[key] ? "is-on" : ""} />)}</div>
          <div className="zone-effect-controls">
            <button type="button" className="zone-step-btn" aria-label={`ลด ${label}`} onClick={() => setZone(key, -1)} disabled={plan.zone[key] <= 0}><Minus size={16} /></button>
            <output className="zone-effect-value">{plan.zone[key]}</output>
            <button type="button" className="zone-step-btn" aria-label={`เพิ่ม ${label}`} onClick={() => setZone(key, 1)} disabled={zonePointsLeft < 1 || plan.zone[key] >= rules.zoneMaxPerField}><Plus size={16} /></button>
          </div>
        </div>)}
      </section>
      <p className="training-muted-line">Zone ใช้ได้ 1 ครั้งต่อการแข่งก่อน Run ผลของคะแนน เต๋า และโทษ Blocked ใช้กับ Run ถัดไป ส่วนการฟื้น Stamina และความเร่งเกิดทันที</p>
    </section>

    <ul className="tf-pr-checks" aria-label="ความพร้อมก่อนแข่ง">
      {checks.map(([done, text]) => <li key={text} className={done ? "is-done" : ""}>{done ? "✓" : "○"} {text}</li>)}
    </ul>
    <div className="tf-pr-start">
      <p className="training-muted-line">สนาม {E.PRACTICE_TRACK.name} · {E.PRACTICE_TRACK.distanceM} m · {E.PRACTICE_TRACK.path.length} เทิร์น · คู่แข่ง rookie 8 คน · ใช้ข้อมูลฝึกเท่านั้น ไม่กระทบโปรไฟล์ของคุณ</p>
    </div>
  </div>;
}

/* -------------------------------- the race -------------------------------- */
function toTrackPlayers(game, youAvatar) {
  const scores = game.runners.map((runner) => runner.score);
  const min = Math.min(...scores) - 25;
  const max = Math.max(...scores) + 25;
  return game.runners.map((runner) => ({
    id: runner.id, name: runner.name, score: runner.score, current_lane: runner.lane, running_style: runner.style.toLowerCase(),
    display_number: runner.entry, pack_state: runner.color === "Gold" ? "in" : "out",
    progress_ratio: Math.min(0.94, Math.max(0.06, (runner.score - min) / Math.max(1, max - min))),
    track_avatar: runner.isYou ? (youAvatar || mobImage(`rookie_${runner.style.toLowerCase()}`)) : mobImage(runner.avatarKey),
  }));
}

/* Result card laid out like the bot's race_dice_preview image: art + turn/style/score on the left, speed, path/pack/lane,
   dice, stat bonuses and the total on the right, stamina / mana / reroll counts underneath.
   It renders a snapshot (`view`) so earlier cards in the chat log keep their numbers. */
function makeRollView(game, avatar) {
  const you = E.youOf(game);
  const result = you.result;
  return {
    turn: game.turn, maxTurn: game.maxTurn, phase: game.phase, style: you.style, score: you.score, lane: you.lane,
    speed: result.speed, pathType: result.pathType, color: result.color, rolls: result.rolls, keptCount: result.selected.length,
    total: result.total, parts: result.parts, penalty: result.penalty, blockedCount: result.blockedCount, fatigue: result.fatigue,
    guarantee: result.guarantee, drain: result.drain, drafting: result.drafting, stamina: you.stamina,
    mana: you.mana, manaNext: you.mana + E.manaRegen(game.rules, you.stats.wit), rerollLeft: you.rerollLeft, witLeft: you.witRerollLeft, avatar,
  };
}

function RollCard({ view }) {
  const parts = view.parts;
  const keptIndexes = new Set(view.rolls.map((value, index) => [value, index]).sort((left, right) => right[0] - left[0]).slice(0, view.keptCount).map((entry) => entry[1]));
  const icon = (key) => statMeta.find((entry) => entry.key === key).icon;
  const art = view.avatar || mobImage(`rookie_${view.style.toLowerCase()}`);
  const chips = [[parts.speedBonus, "speed"], [parts.gutBonus, "gut"], [parts.powerBonus, "power"], [parts.staminaBonus, "stamina"]].filter(([value]) => value > 0);
  return <div className="tf-rollcard">
    <div className="tf-rollcard-art" style={{ backgroundImage: `url(${art})` }}>
      <span className="tf-rollcard-turn">{view.phase}<small>/{view.turn}</small></span>
      <span className="tf-rollcard-style">{view.style}</span>
      <span className="tf-rollcard-score"><small>คะแนน</small>{view.score}</span>
    </div>
    <div className="tf-rollcard-body">
      <div className="tf-rollcard-head">
        <div>
          <h5>ความเร็วปัจจุบัน {Math.floor(view.speed)}</h5>
          <p>{PATH_INFO[view.pathType].label} / {packText(view.color)} / lane {view.lane}</p>
        </div>
        <strong>{view.total}</strong>
      </div>
      <p className="tf-rollcard-dice" aria-label={`เต๋า ${view.rolls.join(", ")}`}>
        {view.rolls.map((value, index) => <span key={index}>{index > 0 ? " , " : ""}<u className={keptIndexes.has(index) ? "is-kept" : "is-dropped"}>{value}</u></span>)}
      </p>
      <p className="tf-rollcard-chips">
        {chips.map(([value, key]) => <span key={key}>+{value}<img src={icon(key)} alt={key} /></span>)}
        {parts.flat > 0 && <span className="is-extra">+{parts.flat} สกิล/Zone</span>}
        {parts.distanceBonus > 0 && <span className="is-extra">+{parts.distanceBonus} ความถนัด</span>}
        {view.penalty > 0 && <span className="is-bad">−{Math.round(view.penalty * 100)}% Blocked</span>}
        {view.fatigue && <span className="is-bad">Fatigue −70%</span>}
        {view.guarantee > 0 && <span className="is-extra">+{view.guarantee} Wit Reroll</span>}
      </p>
      <div className="tf-rollcard-rule"><i /><img src={horseshoeIcon} alt="" /><i /></div>
      <div className="tf-rollcard-foot">
        <div>
          <p><img src={icon("stamina")} alt="Stamina" />{view.stamina.toLocaleString("en-US")} <small>(-{view.drain.toLocaleString("en-US")}{view.drafting ? " Draft" : ""})</small></p>
          <p><img src={skillPointIcon} alt="Mana" />{view.mana} → {view.manaNext} <small>pt.</small></p>
        </div>
        <div className="tf-rollcard-reroll">
          <b>Reroll คงเหลือ</b>
          <span><img src={alarmIcon} alt="สุ่มใหม่" />{view.rerollLeft}<img src={icon("wit")} alt="Wit Reroll" />{view.witLeft}</span>
        </div>
      </div>
    </div>
  </div>;
}

/* ------------------------- full-screen race with typed commands ------------------------- */
export const START_RACE_EVENT = "tf-start-race";
export const RACE_READY_EVENT = "tf-race-ready";
const COACH_IMAGE = coachImage;
const COMMANDS = [
  { cmd: "/game run", fill: "/game run", desc: "ทอยเต๋าเดินในเทิร์นนี้ ใช้หนึ่งครั้งต่อเทิร์น" },
  { cmd: "/game skill", fill: "/game skill", desc: "เปิดเมนูใช้สกิล (และ Zone) ก่อน Run" },
  { cmd: "/game lane target_lane:1-6", fill: "/game lane target_lane:", desc: "เลือกเลน 1–6 สำหรับเทิร์นถัดไป ใช้ได้หลัง Run" },
];

function parseCommand(raw) {
  const text = raw.trim().replace(/\s+/g, " ");
  if (!text) return { type: "empty" };
  const match = text.match(/^\/game\s+(run|skill|lane)(?:\s+(.*))?$/i);
  if (!match) return { type: "unknown", text };
  const name = match[1].toLowerCase();
  if (name !== "lane") return { type: name };
  const arg = (match[2] || "").trim();
  const lane = arg.match(/^(?:target_lane\s*:\s*)?(\d+)$/i);
  return lane ? { type: "lane", lane: Number(lane[1]) } : { type: "lane-invalid" };
}

/* Trainer warnings for the open skill menu (no "use it" advice, only "this chance may slip away"):
   a ready skill whose window closes this turn, or whose condition depends on position and can change next turn. */
function skillWarning(game, skillId) {
  const skill = E.PRACTICE_SKILLS.find((item) => item.id === skillId);
  const trigger = skill.trigger;
  const turn = game.turn;
  const path = game.track.path;
  const phaseEnds = turn >= game.maxTurn || E.phaseOf(turn + 1, game.maxTurn) !== game.phase;
  if (trigger.phase_max !== undefined && trigger.phase_max === game.phase && phaseEnds) return "เทิร์นสุดท้ายที่ใช้ได้ ถ้าไม่ใช้ตอนนี้จะหมดโอกาส";
  if (trigger.lastspurt && turn >= game.maxTurn) return "เทิร์นสุดท้ายแล้ว ถ้าไม่ใช้ตอนนี้จะหมดโอกาส";
  if (trigger.last_corner && turn >= 4) return "โค้งสุดท้ายจบเทิร์นนี้ ถ้าไม่ใช้ตอนนี้จะหมดโอกาส";
  if (trigger.path_type && !path.slice(turn).includes(trigger.path_type)) return "ไม่มีเส้นทางแบบนี้เหลืออีกแล้ว ถ้าไม่ใช้ตอนนี้จะหมดโอกาส";
  if (trigger.position_group || trigger.not_front || trigger.front_blocked || trigger.nearby_uma_count) return "เงื่อนไขขึ้นกับตำแหน่ง เทิร์นหน้าอาจหลุดได้";
  return null;
}

/* One short tip at a time, chosen from the current state (the trainer talks at key moments, not on a timer). */
function tipFor(game, skillMenuSeen, menuWarnings) {
  if (game.finished) return null;
  const you = E.youOf(game);
  const turn = game.turn;
  if (menuWarnings?.length) {
    const first = menuWarnings[0];
    return { key: `menu-${turn}-${menuWarnings.map((item) => item.id).join(",")}`, text: `${first.name}: ${first.text}${menuWarnings.length > 1 ? ` (และอีก ${menuWarnings.length - 1} อย่าง)` : ""}` };
  }
  if (!game.ran) {
    if (turn === 1) return { key: "t1", text: "พิมพ์ /game run เพื่อทอยเต๋าเทิร์นแรก ถ้าลืมคำสั่ง กดปุ่ม “ไกด์คำสั่ง” ด้านบนได้เลย" };
    if (you.stamina / you.maxStamina < 0.3) return { key: `low-${turn}`, text: "Stamina เหลือน้อยแล้ว ถ้าไม่พอจ่ายต้นทุนจะเกิด Fatigue ลดคะแนน 70% ลองเลือกเลนในหรือเกาะ Draft" };
    if (game.phase === 3 && turn === game.maxTurn / 2 + 1) return { key: "p3", text: "เข้า Phase 3 แล้ว Guts เริ่มทำงาน และตารางเต๋าของสายคุณเปลี่ยน ดู In Pack / Off Pack ก่อน Run" };
    if (!skillMenuSeen && turn >= 2) return { key: "skillhint", text: "ลองพิมพ์ /game skill ดูว่าสกิลไหนใช้ได้ก่อน Run สกิลหลายตัวและ Zone รวมผลกันในรอบเดียวได้" };
    if (turn === game.maxTurn) return { key: "last", text: "เทิร์นสุดท้ายแล้ว! ถ้ายังไม่ได้ใช้ Zone หรือสกิลที่เหลือ ใช้ตอนนี้เลย" };
    return { key: `idle-${turn}`, text: `เทิร์น ${turn}: คุณเป็น ${packText(you.color)} ใน Phase ${game.phase} พิมพ์ /game run เมื่อพร้อม` };
  }
  const result = you.result;
  if (result.fatigue) return { key: `fat-${turn}`, text: "เกิด Fatigue เพราะ Stamina ไม่พอ คะแนนถูกลด 70% เทิร์นหน้าควรเลือกเลนที่ถูกกว่า" };
  if (result.blockedCount > 0) return { key: `blk-${turn}`, text: "ถูก Blocked เพราะวิ่งผ่านคู่แข่งในเลนเดียวกัน ลองเปลี่ยนเลนด้วย /game lane ก่อนเทิร์นถัดไป" };
  if (turn <= 3 && you.pendingLane === null) {
    const text = you.lane > 1
      ? `ช่วงต้นเกมควรย้ายเลนก่อนยืนยัน เลนในถูกกว่า (เลน 1 ต้นทุนต่ำสุด) ช่วยประหยัด Stamina ลองพิมพ์ /game lane target_lane:${you.lane - 1}`
      : "ช่วงต้นเกมคุณอยู่เลน 1 ซึ่งถูกสุดแล้ว แต่ถ้ามีคู่แข่งแน่นเลนเดียวกันจะโดน Blocked ลองดูว่าควรสลับเลนไหม (/game lane target_lane:N)";
    return { key: `lane-${turn}`, text };
  }
  if (E.canWitReroll(game) && result.total < 70) return { key: `wit-${turn}-${you.witRerollLeft}`, text: "คะแนนยังต่ำ ลองกด Wit Reroll ผลใหม่จะดีกว่าเดิมเสมอ" };
  return { key: `ran-${turn}-${you.rerollLeft}-${you.rushUsed}`, text: "ตัดสินใจต่อได้: Reroll, Rush, Delay แล้วเลือกเลนด้วย /game lane target_lane:N ก่อนกดยืนยัน" };
}

function GuideModal({ onClose }) {
  return <div className="tf-rs-guide-backdrop" onClick={onClose}>
    <div className="tf-modal tf-rs-guide" role="dialog" aria-modal="true" aria-labelledby="tf-guide-title" onClick={(event) => event.stopPropagation()}>
      <small className="tf-term-tag">ไกด์คำสั่ง</small>
      <h3 id="tf-guide-title">คำสั่งที่ใช้ในการแข่ง</h3>
      <table className="tf-rs-guide-table">
        <tbody>
          {COMMANDS.map((item) => <tr key={item.cmd}><td><code>{item.cmd}</code></td><td>{item.desc}</td></tr>)}
        </tbody>
      </table>
      <h4>ลำดับในหนึ่งเทิร์น</h4>
      <ol>
        <li>(ไม่บังคับ) <code>/game skill</code> แล้วใช้สกิลหรือ Zone</li>
        <li><code>/game run</code> ทอยเต๋า</li>
        <li>(ไม่บังคับ) ปุ่ม Reroll หรือ Wit Reroll</li>
        <li>(ไม่บังคับ) ปุ่ม Rush หรือ Delay และ <code>/game lane target_lane:N</code></li>
        <li>กดปุ่ม ยืนยัน เพื่อไปเทิร์นถัดไป</li>
      </ol>
      <p className="training-muted-line">ปุ่มต่างๆ จะปรากฏเหนือช่องพิมพ์เมื่อใช้ได้ เหมือนปุ่มในข้อความของบอทใน Discord</p>
      <button type="button" className="training-primary-btn" onClick={onClose} autoFocus>เข้าใจแล้ว</button>
    </div>
  </div>;
}

function RaceScreen({ initialGame, avatar, onAbandon, onRetry, onFinishTraining }) {
  const [game, setGame] = useState(initialGame);
  const [log, setLog] = useState(() => [{ id: 0, role: "bot", kind: "text", text: "ยินดีต้อนรับสู่ Pre-Race! พิมพ์ /game run เพื่อเริ่มทอยเต๋า (กด “ไกด์คำสั่ง” ถ้าลืมคำสั่ง)" }]);
  const [input, setInput] = useState("");
  const [skillMenu, setSkillMenu] = useState(false);
  const [skillMenuSeen, setSkillMenuSeen] = useState(false);
  const [guide, setGuide] = useState(false);
  const [pane, setPane] = useState("field");
  const [dismissed, setDismissed] = useState(() => new Set());
  const chatRef = useRef(null);
  const you = E.youOf(game);
  const players = toTrackPlayers(game, avatar);
  const staminaPercent = Math.round((you.stamina / you.maxStamina) * 100);
  const pathType = game.track.path[game.turn - 1];
  const rng = Math.random;

  const say = (entries) => setLog((current) => [...current, ...entries.map((entry, index) => ({ id: current.length + index, ...entry }))]);
  const bot = (text) => ({ role: "bot", kind: "text", text });
  const act = (mutate) => { const next = structuredClone(game); const outcome = mutate(next); setGame(next); return { next, outcome }; };
  const scrollChat = () => requestAnimationFrame(() => { if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight; });
  const replaceLastRoll = (view) => setLog((current) => {
    const index = current.map((entry) => entry.kind).lastIndexOf("roll");
    return index < 0 ? current : current.map((entry, i) => (i === index ? { ...entry, view } : entry));
  });

  const menuWarnings = useMemo(() => {
    if (!skillMenu || game.ran || game.finished) return [];
    const rows = E.youOf(game).skills.filter((slot) => E.skillCheck(game, slot.id).ok).map((slot) => ({ id: slot.id, name: E.PRACTICE_SKILLS.find((item) => item.id === slot.id).name, text: skillWarning(game, slot.id) }));
    if (E.canUseZone(game) && game.turn >= game.maxTurn) rows.push({ id: "zone", name: "Zone", text: "เทิร์นสุดท้ายแล้ว ถ้าไม่ใช้ตอนนี้จะหมดโอกาส" });
    return rows.filter((row) => row.text);
  }, [skillMenu, game]);
  const latestRoll = [...log].reverse().find((entry) => entry.kind === "roll");
  const tip = tipFor(game, skillMenuSeen, menuWarnings);
  const showTip = tip && !dismissed.has(tip.key);

  const submit = (event) => {
    event.preventDefault();
    const raw = input;
    const command = parseCommand(raw);
    if (command.type === "empty") return;
    setInput("");
    const userEntry = { role: "user", kind: "text", text: raw.trim() };
    if (command.type === "unknown") { say([userEntry, bot("ไม่รู้จักคำสั่งนี้ คำสั่งต้องขึ้นต้นด้วย /game เช่น /game run /game skill หรือ /game lane target_lane:3 (กด “ไกด์คำสั่ง” ดูทั้งหมด)")]); scrollChat(); return; }
    if (command.type === "run") {
      if (game.ran) { say([userEntry, bot("คุณทอยไปแล้วในเทิร์นนี้ ใช้ปุ่ม Reroll / Rush / Delay หรือกด ยืนยัน เพื่อไปเทิร์นถัดไป")]); scrollChat(); return; }
      const { next } = act((state) => E.runTurn(state, rng));
      const board = E.ranking(next).slice(0, 5);
      say([userEntry, { role: "bot", kind: "roll", view: makeRollView(next, avatar) },
        { role: "bot", kind: "rank", board, text: "อันดับตอนนี้ (Top 5)" },
        bot("ตัดสินใจต่อได้: Reroll / Wit Reroll, Rush / Delay และ /game lane target_lane:N (มีผลเทิร์นถัดไป) แล้วกดยืนยัน")]);
      setSkillMenu(false);
      scrollChat();
      return;
    }
    if (command.type === "skill") {
      if (game.ran) { say([userEntry, bot("ใช้สกิลได้ก่อน Run เท่านั้น ตอนนี้ทอยไปแล้ว กดยืนยันแล้วลองใหม่เทิร์นหน้า")]); scrollChat(); return; }
      setSkillMenu(true); setSkillMenuSeen(true);
      say([userEntry, bot("เมนูใช้สกิล: เลือกสกิลที่ใช้ได้ หรือกด Zone (ใช้ได้ครั้งเดียวต่อการแข่ง) แล้วพิมพ์ /game run")]);
      scrollChat();
      return;
    }
    if (command.type === "lane-invalid") { say([userEntry, bot("รูปแบบคำสั่งเลนคือ /game lane target_lane:3 (เลน 1–6)")]); scrollChat(); return; }
    if (command.type === "lane") {
      if (command.lane < 1 || command.lane > 6) { say([userEntry, bot("เลนต้องอยู่ระหว่าง 1 ถึง 6")]); scrollChat(); return; }
      if (!game.ran) { say([userEntry, bot("เลือกเลนได้หลัง Run (มีผลเทิร์นถัดไป) พิมพ์ /game run ก่อน")]); scrollChat(); return; }
      act((state) => E.setLane(state, command.lane));
      say([userEntry, bot(`ตั้งเลนเทิร์นถัดไปเป็นเลน ${command.lane} (ต้นทุน ${rules.laneCosts[command.lane]} STA ก่อนคูณเส้นทาง)`)]);
      scrollChat();
    }
  };

  const reroll = (kind) => {
    const before = you.result.total;
    const { next } = act((state) => E.reroll(state, rng, kind));
    replaceLastRoll(makeRollView(next, avatar));
    const after = E.youOf(next).result.total;
    say([bot(`${kind === "wit" ? "Wit Reroll" : "สุ่มใหม่"}: ${before} → ${after}${after < before ? " (ต่ำลง)" : ""}`)]);
    scrollChat();
  };
  const useRush = () => { const { outcome } = act((state) => E.rush(state)); say([bot(outcome ? `Rush! Score +${outcome.gain}` : "ใช้ Rush ไม่ได้")]); scrollChat(); };
  const useDelay = () => { const { outcome } = act((state) => E.delay(state)); say([bot(outcome ? `Delay! ถอย ${outcome.moveBack} Score ดึง ${outcome.target.name} เข้า In Pack` : "ยังไม่มีผู้ตามที่เข้าเงื่อนไข Delay")]); scrollChat(); };
  const confirm = () => {
    const { next } = act((state) => E.confirmTurn(state));
    if (next.finished) { say([bot("จบการแข่งขัน! ดูผลสรุปได้เลย")]); return; }
    const me = E.youOf(next);
    say([bot(`เทิร์น ${next.turn}/${next.maxTurn} เริ่มแล้ว · Phase ${next.phase} · คุณเป็น ${packText(me.color)} · เลน ${me.lane} · Mana ${me.mana}`)]);
    scrollChat();
  };
  const castSkill = (id) => {
    const skill = E.PRACTICE_SKILLS.find((item) => item.id === id);
    const { outcome } = act((state) => E.activateSkill(state, id));
    say([bot(outcome.ok ? `ใช้สกิล ${skill.name} สำเร็จ (Mana −${skill.cost})` : `ใช้ ${skill.name} ไม่ได้: ${outcome.reason}`)]);
    scrollChat();
  };
  const useZoneNow = () => { act((state) => E.activateZone(state)); say([bot("ใช้ Zone แล้ว! ผลแบบรอบนี้จะรวมกับ Run ถัดไป")]); scrollChat(); };

  const delayInfo = E.delayTarget(game);
  const suggestions = input.startsWith("/") || input === "" ? COMMANDS.filter((item) => item.cmd.startsWith(input.trim().toLowerCase().slice(0, 6)) || input.trim() === "" || item.cmd.includes(input.trim().toLowerCase())) : [];

  useEffect(() => {
    const onKey = (event) => { if (event.key === "Escape" && guide) setGuide(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide]);

  const finished = game.finished;
  const board = finished ? E.ranking(game) : [];
  const won = finished && board.find((entry) => entry.isYou)?.rank === 1;

  return createPortal(
    <section className={`tf-rs is-pane-${pane}`} role="dialog" aria-modal="true" aria-label="สนามฝึก Pre-Race">
      <header className="tf-rs-head">
        <b>Pre-Race</b>
        <span className="training-tag is-distance">เทิร์น {game.turn}/{game.maxTurn} · Phase {game.phase}</span>
        <span className="training-tag is-track"><img className="tf-pr-path-icon" src={RACE_PATH_ICONS[pathType]} alt="" />{PATH_INFO[pathType].label}</span>
        <span className={`training-tag ${you.color === "Gold" ? "is-gold" : "is-gray"}`}>{packText(you.color)}</span>
        <span className="training-tag is-turns">Mana {you.mana}</span>
        <span className="tf-rs-spacer" />
        <button type="button" className="training-secondary-btn" onClick={() => setGuide(true)}>ไกด์คำสั่ง</button>
        <button type="button" className="training-ghost-btn" onClick={onAbandon}>ออกจากการแข่ง</button>
      </header>

      <div className="tf-rs-tabs" role="tablist" aria-label="เลือกมุมมอง">
        <button type="button" role="tab" aria-selected={pane === "field"} className={pane === "field" ? "is-on" : ""} onClick={() => setPane("field")}>สนามแข่ง</button>
        <button type="button" role="tab" aria-selected={pane === "chat"} className={pane === "chat" ? "is-on" : ""} onClick={() => setPane("chat")}>แชทคำสั่ง</button>
      </div>
      <div className="tf-rs-main">
        <div className="tf-rs-field tf-pack-lab">
          <CourseStrip current={game.turn} />
          <div className="race-replay-page">
            <div className="race-replay-stage">
              <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${laneY(number)}%` }} />)}</div>
              <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${laneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
              <RacePositionTrack players={players} currentUserId="you" label="ตำแหน่งนักวิ่งในสนามฝึก" />
            </div>
          </div>
          <div className="tf-stamina" role="img" aria-label={`Stamina ${staminaPercent}%`}>
            <span>Stamina</span><i><b style={{ width: `${staminaPercent}%` }} className={staminaPercent <= 25 ? "is-low" : ""} /></i><em>{you.stamina.toLocaleString("en-US")} / {you.maxStamina.toLocaleString("en-US")}</em>
          </div>
          {latestRoll && <div className="tf-rs-latest"><RollCard view={latestRoll.view} /></div>}
        </div>

        <div className="tf-rs-chat" ref={chatRef} aria-live="polite">
          {log.map((entry) => entry.role === "user"
            ? <div key={entry.id} className="tf-rs-msg is-user"><code>{entry.text}</code></div>
            : <div key={entry.id} className="tf-rs-msg is-bot">
              <img src={botIcon} alt="" /><div>
                <b>UmaBot</b>
                {entry.kind === "text" && <p>{entry.text}</p>}
                {entry.kind === "roll" && <RollCard view={entry.view} />}
                {entry.kind === "rank" && <><p>{entry.text}</p><ol className="tf-rs-rank">{entry.board.map((row) => <li key={row.id} className={row.isYou ? "is-you" : ""}><b>{row.rank}</b><span>{row.name}</span><strong>{row.score}</strong></li>)}</ol></>}
              </div>
            </div>)}
        </div>
      </div>

      <footer className="tf-rs-dock">
        {skillMenu && !game.ran && <div className="tf-rs-skillmenu">
          <div className="tf-pr-buttons tf-rs-skillhead">
            <button type="button" className="tf-reroll-btn is-wit" disabled={!E.canUseZone(game)} onClick={useZoneNow}>Zone {you.zoneUsed ? "(ใช้แล้ว)" : ""}</button>
            {menuWarnings.find((row) => row.id === "zone") && <em className="tf-rs-advice">⚠ {menuWarnings.find((row) => row.id === "zone").text}</em>}
            <button type="button" className="training-ghost-btn" onClick={() => setSkillMenu(false)} aria-label="ปิดเมนูสกิล">ปิดเมนูสกิล ✕</button>
          </div>
          <ul className="tf-pr-skilllist">
            {you.skills.map((slot) => {
              const skill = E.PRACTICE_SKILLS.find((item) => item.id === slot.id);
              const check = E.skillCheck(game, slot.id);
              return <li key={slot.id} className={check.ok ? "is-ready" : ""}>
                <span className="skill-icon-box">{getSkillIcon(skill.icon)}</span>
                <div><b>{skill.name}</b><small>{check.ok ? "ใช้ได้ตอนนี้" : check.reason} · Mana {skill.cost}{slot.cooldown > 0 ? ` · CD ${slot.cooldown}` : ""}</small>{menuWarnings.find((row) => row.id === slot.id) && <em className="tf-rs-advice">⚠ {menuWarnings.find((row) => row.id === slot.id).text}</em>}</div>
                <button type="button" className="tf-reroll-btn is-normal" disabled={!check.ok} onClick={() => castSkill(slot.id)}>ใช้</button>
              </li>;
            })}
          </ul>
        </div>}


        <form className="tf-rs-input" onSubmit={submit}>
          <input value={input} onChange={(event) => setInput(event.target.value)} placeholder={finished ? "จบการแข่งแล้ว" : "พิมพ์คำสั่ง เช่น /game run"} disabled={finished} autoFocus aria-label="ช่องพิมพ์คำสั่ง" autoComplete="off" spellCheck="false" />
          <button type="submit" className="training-primary-btn" disabled={finished}>ส่ง</button>
        </form>
        {!finished && <div className="tf-rs-suggest">{suggestions.map((item) => <button type="button" key={item.cmd} onClick={() => setInput(item.fill)} title={item.desc}><code>{item.cmd}</code><small>{item.desc}</small></button>)}</div>}
        {game.ran && !finished && <div className="tf-rs-actions">
          <button type="button" className="tf-reroll-btn is-normal" disabled={!E.canReroll(game)} onClick={() => reroll("normal")}>🎲 สุ่มใหม่ <small>เหลือ {you.rerollLeft}</small></button>
          <button type="button" className="tf-reroll-btn is-wit" disabled={!E.canWitReroll(game)} onClick={() => reroll("wit")}>Wit Reroll <small>เหลือ {you.witRerollLeft}</small></button>
          <button type="button" className="tf-reroll-btn is-rush" disabled={!E.canRush(game)} onClick={useRush}>Rush <small>{you.rushUsed ? "ใช้แล้ว" : `+${E.rushGain(you)} Score`}</small></button>
          <button type="button" className="tf-reroll-btn is-delay" disabled={!delayInfo} onClick={useDelay}>Delay <small>{delayInfo ? `ถอย ${delayInfo.moveBack}` : "ไม่เข้าเงื่อนไข"}</small></button>
          <button type="button" className="training-primary-btn" onClick={confirm}>{game.turn >= game.maxTurn ? "จบการแข่ง" : "ยืนยัน"}</button>
        </div>}
      </footer>

      {showTip && <div className="tf-rs-coach" role="status">
        <img src={COACH_IMAGE} alt="" />
        <p>{tip.text}</p>
        <button type="button" aria-label="ปิดคำแนะนำ" onClick={() => setDismissed((current) => new Set(current).add(tip.key))}>×</button>
      </div>}

      {guide && <GuideModal onClose={() => setGuide(false)} />}

      {finished && <div className="tf-rs-results">
        <div className="tf-rs-results-card">
          <h4 className={won ? "is-win" : ""}>{won ? "คุณชนะการแข่งขัน!" : `คุณได้อันดับ ${board.find((entry) => entry.isYou).rank} ลองปรับแผนแล้วแข่งใหม่`}</h4>
          <ol className="tf-pr-board">
            {board.map((entry) => <li key={entry.id} className={entry.isYou ? "is-you" : ""}>
              <b>{entry.rank}</b>
              <img src={entry.isYou ? (avatar || mobImage(`rookie_${entry.style.toLowerCase()}`)) : mobImage(entry.avatarKey)} alt="" />
              <span>{entry.name} <small>{entry.style}</small></span><strong>{entry.score}</strong>
            </li>)}
          </ol>
          <div className="tf-pr-recap">
            <h5>สรุปการแข่งของคุณ</h5>
            <div className="tf-pr-recap-row is-head"><span>เทิร์น</span><span>เส้นทาง</span><span>เลน</span><span>สถานะ</span><span>คะแนน</span><span>เหตุการณ์</span></div>
            {game.history.map((entry) => <div className="tf-pr-recap-row" key={entry.turn}>
              <span>{entry.turn} · P{entry.phase}</span>
              <span><img src={RACE_PATH_ICONS[entry.pathType]} alt={PATH_INFO[entry.pathType].label} /></span>
              <span>{entry.lane}</span><span>{packText(entry.color)}</span><span>+{entry.total}</span>
              <span>{[entry.drafting && "Draft", entry.blockedCount > 0 && `Blocked ${entry.blockedCount}`, entry.fatigue && "Fatigue", entry.guarantee > 0 && "Wit Reroll"].filter(Boolean).join(" · ") || "-"}</span>
            </div>)}
          </div>
          {won && <p className="tf-rs-win-note">ยินดีด้วย คุณผ่านหลักสูตรเริ่มต้นแล้ว ก่อนแข่งจริงอย่าลืมจัด Stats สกิล และ Zone บนเว็บให้เสร็จก่อนห้องเริ่ม แล้วใช้ /game run ทุกเทิร์น</p>}
          <div className="tf-rs-results-actions">
            {won && <button type="button" className="training-primary-btn" onClick={onFinishTraining}>ยืนยันจบการสอน</button>}
            <button type="button" className="training-secondary-btn" onClick={onRetry}><RotateCcw size={16} aria-hidden="true" /> แข่งใหม่ (กลับไปปรับแผน)</button>
          </div>
        </div>
      </div>}
    </section>,
    document.body,
  );
}

export function PracticeRace({ onFinish }) {
  const avatar = useTrainingAvatar();
  const [plan, setPlan] = useState({ style: "Pace", stats: baseStats(), skills: [], zone: EMPTY_ZONE });
  const [game, setGame] = useState(null);
  const [round, setRound] = useState(0);

  const ready = sumValues(plan.stats) - STAT_KEYS.length === E.PRACTICE_STAT_POOL
    && plan.skills.length === 4
    && sumValues(plan.zone) === rules.zonePoints;

  // Tell the lesson's start button whether the plan is complete.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(RACE_READY_EVENT, { detail: ready }));
    return () => window.dispatchEvent(new CustomEvent(RACE_READY_EVENT, { detail: false }));
  }, [ready]);

  const start = () => {
    if (!ready) return;
    setGame(E.createRace({ rules, rng: Math.random, you: { style: plan.style, stats: plan.stats, skills: plan.skills, zone: plan.zone } }));
    setRound((value) => value + 1);
  };

  const startRef = useRef(start);
  useEffect(() => { startRef.current = start; });
  useEffect(() => {
    const handler = () => startRef.current();
    window.addEventListener(START_RACE_EVENT, handler);
    return () => window.removeEventListener(START_RACE_EVENT, handler);
  }, []);

  return <div className="training-lab tf-pr-lab">
    <Prep plan={plan} setPlan={setPlan} />
    {game && <RaceScreen key={round} initialGame={game} avatar={avatar} onAbandon={() => setGame(null)} onRetry={() => setGame(null)} onFinishTraining={() => { setGame(null); onFinish?.(); }} />}
    <p className="training-muted-line">สนามฝึกจำลองด้วยกติกาเดียวกับบอทโดยย่อ: ความถนัดทุกอย่างเป็นระดับต่ำสุด (ไม่มีโบนัส) ไม่มีสภาพอากาศ คู่แข่ง rookie 8 คนใช้สกิลและ Zone จริงของตัวเอง ใช้อัตโนมัติเมื่อเข้าเงื่อนไข ไม่ใช่ AI จริงของบอท ผลทั้งหมดอยู่ในหน้านี้เท่านั้น ไม่มีการบันทึกใดๆ</p>
  </div>;
}
