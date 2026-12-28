/** @jsxImportSource @stat-icons */
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowDown, ArrowRight, BookOpenCheck, CheckCircle2, ChevronDown, ChevronUp, ChevronRight, ClipboardCheck, Dumbbell, Flame, Flag, Gauge, Hourglass, Layers, ListChecks, Lock, Play, Route, Ruler, RotateCcw, Sparkles, Target, Trophy, Zap, Brain, Heart, Footprints } from "lucide-react";
import { useGameConfig } from "../../api/useGameConfig";
import rules from "../../data/systemGuideRules.json";
import { DISTANCE_LABELS, PATH_INFO, TRACK_LABELS, buildCourse, getRace } from "../../data/trainingCourse";
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { raceImageMap } from "../../utils/raceSchedule";
import { AptitudeLab, BlockedLab, CourseRouteLab, DelayLab, DraftLab, DiceFrontPace, DiceLateEnd, DiceTableLab, LaneTrackLab, ManaLab, PackLab, PathCostLab, PrepBoard, RerollLab, RouteLab, RushLab, ScenarioView, SkillOverview, StatLab, WitRerollTable, ZoneLab } from "../../components/training/TrainingLabs";
import { TypedLines } from "../../components/training/Typewriter";
import { QUEST_DONE_EVENT, SkillsSandbox, ZoneSandbox } from "../../components/training/WebSandbox";
import RealSkillCard from "../../components/training/RealSkillCard";
import SkillText from "../../components/training/SkillText";
import { zoneSummaryLines } from "../../utils/zoneEffects";
import { PRACTICE_SKILLS } from "../../data/practiceSkills";
import { effectText, triggerText } from "../../utils/skillText";
import { getSkillIcon } from "../../utils/getSkillIcon";
import { PracticeRace, RACE_READY_EVENT } from "../../components/training/PracticeRace";
import { ComboLab } from "../../components/training/ComboLab";
import { SpeedLab } from "../../components/training/SpeedLab";
import { TrainingAvatarContext } from "../../components/training/TrainingAvatar";
import { useTypewriter } from "../../hooks/useTypewriter";
import { primeTypingSound } from "../../utils/typingSound";
import { getGradeImage } from "../../utils/grade";
import { statMeta } from "../../data/statMeta";
import { GLOSSARY } from "../../data/trainingGlossary";
import "../../styles/trainingPage.css";
import coachImage from "../../assets/training/trainer_advice.webp";

const LABS = {
  "stat-lab": StatLab,
  "pack-lab": PackLab,
  "practice-race": PracticeRace,
  "combo-lab": ComboLab,
  "speed-lab": SpeedLab,
  "skills-sandbox": SkillsSandbox,
  "zone-sandbox": ZoneSandbox,
  "reroll-lab": RerollLab,
  "dice-table": DiceTableLab,
  "dice-front-pace": DiceFrontPace,
  "dice-late-end": DiceLateEnd,
  "apt-lab": AptitudeLab,
  "path-guide": PathCostLab,
  "lane-track": LaneTrackLab,
  "course-route": CourseRouteLab,
  "draft-lab": DraftLab,
  "delay-lab": DelayLab,
  "rush-lab": RushLab,
  "wit-table": WitRerollTable,
  "skill-overview": SkillOverview,
  "blocked-lab": BlockedLab,
  "route-lab": RouteLab,
  "mana-lab": ManaLab,
  "zone-lab": ZoneLab,
  "prep-board": PrepBoard,
};
const COACH_IMAGE = coachImage;
const EMPTY_PROGRESS = { completed: [], passed: [], resume: null };

function storageKey(userId) {
  return `uma-training-progress:v2:${userId || "guest"}`;
}

function loadProgress(userId) {
  try {
    const raw = JSON.parse(window.localStorage.getItem(storageKey(userId)) || "null");
    if (!raw || typeof raw !== "object") return EMPTY_PROGRESS;
    return {
      completed: Array.isArray(raw.completed) ? raw.completed.filter((id) => typeof id === "string") : [],
      passed: Array.isArray(raw.passed) ? raw.passed.filter((id) => typeof id === "string") : [],
      resume: raw.resume && typeof raw.resume.lesson === "string" && Number.isInteger(raw.resume.step) ? raw.resume : null,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function Coach({ lines, name = "ผู้ฝึกสอน" }) {
  return <div className="training-coach">
    <div className="training-coach-avatar"><img src={COACH_IMAGE} alt="" width="112" height="112" /><span>{name}</span></div>
    <div className="training-bubble" role="note">{lines.map((line) => <p key={line}>{line}</p>)}</div>
  </div>;
}

/* Turn-by-turn path of a race: one icon per turn, grouped by Phase. */
function RouteStrip({ race, highlight = [] }) {
  return <div className="training-route-strip is-flat" role="list" aria-label={`เส้นทางแต่ละเทิร์นของ ${race.name}`}>
    {race.path.map((pathId, index) => {
      const turn = index + 1;
      return <span key={turn} role="listitem" className={`training-route-turn${highlight.includes(turn) ? " is-highlight" : ""}`} title={`เทิร์น ${turn}: ${PATH_INFO[pathId].label}`}>
        <img src={RACE_PATH_ICONS[pathId]} alt={PATH_INFO[pathId].label} />
        <em>{PATH_INFO[pathId].label}</em>
      </span>;
    })}
  </div>;
}

function QuizVisual({ visual, action }) {
  if (visual.scenario) return <ScenarioView scenario={visual.scenario} action={action} />;
  const race = getRace(visual.raceId);
  if (!race) return null;
  return <div className="training-quiz-visual-wrap">
    <figure className="training-quiz-visual">
      <img src={raceImageMap[race.id]} alt={`สนาม ${race.name}`} />
      <figcaption>
        <b>{race.name}</b>
        <span className="training-tag is-track">{TRACK_LABELS[race.track]}</span>
        <span className="training-tag is-distance">{DISTANCE_LABELS[race.distanceType]} · {race.course.distance_m.toLocaleString("en-US")} m</span>
        <span className="training-tag is-turns">{race.turns} เทิร์น</span>
        {visual.lane && <span className="training-tag is-style">วิ่งเลน {visual.lane}</span>}
        {visual.style && <span className="training-tag is-style">สายวิ่ง {visual.style}</span>}
      </figcaption>
    </figure>
    {visual.path && <RouteStrip race={race} highlight={visual.highlight} />}
  </div>;
}

const GROUP_LABELS = { front: "กลุ่มหน้า", middle: "กลุ่มกลาง", back: "กลุ่มท้าย" };

/* Quiz where the options are the real skill cards equipped in a situation. After checking, every card says why it can
   or cannot be used (Cooldown, condition, Mana). */
function SkillPick({ pick, picked, onPick, reveal, locked, solved }) {
  const { situation, skillIds, checks, answer, cardsOnly } = pick;
  const isPicked = (index) => !cardsOnly && picked === index;
  const bestIndexes = cardsOnly ? skillIds.map((skillId, index) => (answer.includes(skillId) ? index : -1)).filter((index) => index >= 0) : [answer];
  const solvedSkills = (cardsOnly ? solved : picked === answer) ? bestIndexes.map((index) => PRACTICE_SKILLS.find((item) => item.id === skillIds[index])) : [];
  const zoneHeal = pick.usesZone && solved !== false && solvedSkills.length ? (situation.zone?.self_heal_stamina ?? 0) * 10 : 0;
  const healed = Math.min(100 - situation.stamina, zoneHeal + Math.round(solvedSkills.flatMap((skill) => skill.effects).filter((effect) => effect.type === "recover_stamina").reduce((sum, effect) => sum + effect.value * 10, 0)));
  const cooldownNotes = Object.entries(situation.cooldowns || {}).map(([skillId, left]) => `${PRACTICE_SKILLS.find((skill) => skill.id === skillId)?.name} ติด Cooldown อีก ${left} เทิร์น`);
  return <div className="tf-pick">
    <div className="tf-pick-situation" aria-label="สถานการณ์">
      <div><small>สาย</small><b>{situation.style}</b></div>
      <div><small>ช่วงแข่ง</small><b>Phase {situation.phase} · เทิร์น {situation.turn}/{situation.totalTurns}</b></div>
      <div><small>เส้นทางเทิร์นนี้</small><b><img src={RACE_PATH_ICONS[situation.path]} alt="" /> {PATH_INFO[situation.path].label}{situation.lastCorner ? " (โค้งสุดท้าย)" : ""}</b></div>
      {situation.speed !== undefined && <div className="is-key"><small className="tf-fact-label"><img src={statMeta.find((item) => item.key === "speed")?.icon} alt="" />ความเร็วปัจจุบัน</small><b>{situation.speed}</b></div>}
      {situation.dice && <div><small>ลูกเต๋าที่ทอย</small><b>{situation.dice}</b></div>}
      {!situation.hideResources && <>
        <div className="is-key"><small>Mana ที่มี</small><b>{situation.mana}</b></div>
        <div className={situation.stamina <= 40 ? "is-warn" : ""}><small className="tf-fact-label" data-stat-plain=""><img src={statMeta.find((item) => item.key === "stamina")?.icon} alt="" />Stamina ที่เหลือ</small><b>{situation.maxStamina ? `${Math.round(situation.stamina * situation.maxStamina / 100)} / ${situation.maxStamina.toLocaleString("en-US")}` : `${situation.stamina}%`}{situation.stamina <= 40 ? " · ต่ำ" : ""}</b>{situation.drain && <em>Run เทิร์นนี้ต้องจ่าย {situation.drain}</em>}{situation.need && <em>ต้องจ่ายจนจบสนาม {situation.need.total}</em>}</div>
        <div><small>ตำแหน่ง</small><b>{GROUP_LABELS[situation.group]}</b></div>
      </>}
      {situation.zone && <div className="tf-pick-zone"><b>Zone ที่ประกอบไว้ (ยังไม่ได้ใช้)</b><ul>{zoneSummaryLines(situation.zone).map((line) => <li key={line}>{line}</li>)}</ul></div>}
      {situation.goal && <p className="tf-pick-goal"><b>เป้าหมาย:</b> {situation.goal}</p>}
      {cooldownNotes.length > 0 && <p className="tf-pick-note">{cooldownNotes.join(" · ")}</p>}
    </div>
    {situation.usedLabel && <p className="tf-pick-heading">{situation.usedLabel}</p>}
    <div className={`tf-pick-cards${cardsOnly ? " is-reference" : ""}`} role={cardsOnly ? "list" : "radiogroup"} aria-label="สกิลที่ติดตั้งอยู่">
      {skillIds.map((skillId, index) => {
        const skill = PRACTICE_SKILLS.find((item) => item.id === skillId);
        const check = checks[index];
        return <div className={`tf-pick-card${isPicked(index) ? " is-picked" : ""}${reveal ? (check.best ? " is-ok" : check.ok ? " is-maybe" : " is-no") : ""}`} key={skillId}>
          <RealSkillCard skill={skill} triggerText={triggerText(skill.trigger)} effects={effectText(skill)} selected={isPicked(index)} disabled={locked}
            onClick={cardsOnly ? undefined : () => onPick(index)} />
          {reveal && !pick.noReasons && <p className="tf-pick-reason"><b>{check.best ? "ดีที่สุด" : check.ok ? "ใช้ได้" : "ใช้ไม่ได้"}</b> {check.best ? "ผ่านทั้ง Cooldown เงื่อนไข และ Mana และเหมาะกับสถานการณ์ที่สุด" : check.reason.replace(/^ใช้ได้ แต่/, "แต่")}</p>}
        </div>;
      })}
    </div>
    {reveal && solvedSkills.length > 0 && <div className="tf-pick-result" aria-live="polite">
      <strong>ผลที่ได้จากการใช้ {pick.usesZone ? "Zone + " : ""}{solvedSkills.map((skill) => skill.name).join(" + ")}</strong>
      {healed > 0 && <div className="tf-pick-stamina" role="img" aria-label={`Stamina ${situation.stamina}% เป็น ${situation.stamina + healed}%`}>
        <span>Stamina</span>
        <i><b className="is-before" style={{ width: `${situation.stamina}%` }} /><b className="is-gain" style={{ width: `${healed}%` }} /></i>
        <em>{situation.maxStamina ? `${Math.round(situation.stamina * situation.maxStamina / 100)} → ${Math.round((situation.stamina + healed) * situation.maxStamina / 100)}` : `${situation.stamina}% → ${situation.stamina + healed}%`}{situation.need ? (situation.stamina + healed) * situation.maxStamina / 100 >= situation.need.total ? ` · พอจ่ายจนจบสนาม ${situation.need.total}` : ` · ไม่พอจ่ายจนจบสนาม ${situation.need.total}` : situation.drain ? (situation.stamina + healed) * situation.maxStamina / 100 >= situation.drain ? ` · พอจ่าย Run ${situation.drain}` : ` · ไม่พอจ่าย Run ${situation.drain}` : ""}</em>
      </div>}
      <ul>{[...(pick.usesZone ? zoneSummaryLines(situation.zone).map((line) => ({ skill: "Zone", line })) : []), ...solvedSkills.flatMap((skill) => effectText(skill).map((line) => ({ skill: skill.name, line })))].map((item, index) => <li key={index}>{cardsOnly && <b>{item.skill}: </b>}<SkillText text={item.line} /></li>)}</ul>
    </div>}
  </div>;
}

/* The check / retry button lives in the player footer, so the answer state is owned by LessonStep. */
function Quiz({ quiz, passed, picked, checked, onPick: setPicked }) {
  const isCorrect = checked && picked === quiz.answer;
  const isWrong = checked && picked !== quiz.answer;
  const solved = passed || isCorrect;
  const shownPick = passed && !checked ? quiz.answer : picked;
  // Scenario quizzes animate the consequence of the chosen option (or of the correct one when revisiting).
  const outcomeIndex = checked ? picked : passed ? quiz.answer : null;
  const outcomeLabel = outcomeIndex === null ? null : quiz.options[outcomeIndex];
  const outcomeAction = outcomeLabel === null ? null : outcomeLabel === "Rush" ? "rush" : outcomeLabel === "Delay" ? "delay" : "none";
  return <div className={`training-quiz${solved ? " is-solved" : ""}${isWrong ? " is-wrong" : ""}`}>
    <div className="training-quiz-tag"><BookOpenCheck size={18} aria-hidden="true" /> Quiz</div>
    <h3>{quiz.prompt}</h3>
    {quiz.visual && <QuizVisual visual={quiz.visual} action={outcomeAction} />}
    {quiz.caseFacts && <div className="tf-pick-situation tf-case" aria-label="ข้อมูลสถานการณ์">
      {quiz.caseFacts.map((fact) => <div key={fact.label} className={fact.key ? "is-key" : fact.warn ? "is-warn" : ""}><small className="tf-fact-label" data-stat-plain={fact.stat ? "" : undefined}>{fact.stat && <img src={statMeta.find((item) => item.key === fact.stat)?.icon} alt="" />}{fact.label}</small><b>{fact.value}</b></div>)}
      {quiz.caseGoal && <p className="tf-pick-goal"><b>หมายเหตุ:</b> {quiz.caseGoal}</p>}
    </div>}
    {quiz.skillPick && <SkillPick pick={quiz.skillPick} picked={shownPick} onPick={setPicked} reveal={solved || isWrong} locked={solved || isWrong} solved={solved} />}
    {(!quiz.skillPick || quiz.skillPick.cardsOnly) && <div className="training-quiz-options" role="radiogroup" aria-label={quiz.prompt}>
      {quiz.options.map((option, index) => {
        const state = solved && index === quiz.answer ? "is-correct" : isWrong && index === picked ? "is-incorrect" : shownPick === index ? "is-picked" : "";
        return <button type="button" role="radio" aria-checked={shownPick === index} key={option} className={state} disabled={solved || isWrong} onClick={() => setPicked(index)}>
          <b>{String.fromCharCode(65 + index)}</b><span><SkillText text={option} /></span>
        </button>;
      })}
    </div>}
    <div className="training-quiz-feedback" aria-live="polite">
      {isWrong && <p className="training-feedback-wrong"><strong>ยังไม่ถูก ลองอีกครั้ง</strong> {quiz.skillPick && !quiz.skillPick.cardsOnly ? "ดูเหตุผลใต้สกิลแต่ละใบ" : quiz.explain}</p>}
      {solved && <p className="training-feedback-right"><CheckCircle2 size={18} aria-hidden="true" /> <span><strong>ถูกต้อง</strong> {quiz.skillPick && !quiz.skillPick.cardsOnly ? "ดูเหตุผลใต้สกิลแต่ละใบว่าทำไมใบอื่นใช้ไม่ได้" : quiz.explain}</span></p>}
    </div>
  </div>;
}

const REVEAL_CONTAINER = { hidden: {}, show: { transition: { staggerChildren: 0.16 } } };
const REVEAL_ITEM = {
  hidden: { opacity: 0, y: 28, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.5, ease: "easeOut" } },
};

const INFO_ICONS = {
  speed: Gauge, stamina: Heart, power: Dumbbell, gut: Flame, wit: Brain,
  track: Route, distance: Ruler, style: Zap,
  cooldown: Hourglass, condition: ListChecks, mana: Sparkles,
  points: Target, ways: Layers, limit: Flag,
  stats: ClipboardCheck, skill: Sparkles, route: Footprints, run: Play,
};
const STAT_TAGLINES = { speed: "ความเร็ว", stamina: "พลังสำรอง", power: "รับมือการถูกบัง", gut: "สู้ช่วงท้าย", wit: "Mana และ Reroll" };
/* Effect of one Stat point, written out per point (statMeta.effects shows totals for a given value). */
const STAT_PER_POINT = {
  speed: ["เพิ่มคะแนนเมื่อทอย +2", "เพิ่มความเร็วเริ่มต้น +0.5", "เพิ่มเพดานความเร็ว +1"],
  stamina: ["พลังเริ่มต้น +100", "เพิ่มคะแนนเมื่อทอย +1"],
  power: ["เพิ่มคะแนนเมื่อทอย +1 (บนเนินขึ้น +3)", "ลดโทษ Blocked −1%", "ความเร่งต่อครั้ง +0.2"],
  gut: ["Phase 3–4 เพิ่มคะแนนเมื่อทอย +1", "ถูกบังชน +3 ต่อคู่แข่ง (สูงสุด 2 คน = +6)", "เทิร์นถัดไปคงโบนัสครึ่งหนึ่ง", "In Pack Phase 3–4 Stamina ที่ต้องใช้ลดลง −2%"],
  wit: ["Mana เริ่มต้น +10", "ฟื้น Mana ต่อเทิร์น +2"],
};
const INFO_CONTAINER = { hidden: {}, show: { transition: { staggerChildren: 0.18, delayChildren: 0.1 } } };
const INFO_ITEM = {
  hidden: { opacity: 0, y: 30, scale: 0.94 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 220, damping: 20 } },
};

/* Shown immediately with the step title: a banner plus colour-coded cards (optionally joined by arrows). */
function StepInfographic({ info }) {
  const reduceMotion = useReducedMotion();
  const isFlow = info.type === "flow";
  return <motion.div className={`tf-info${isFlow ? " is-flow" : ""}`} variants={INFO_CONTAINER} initial={reduceMotion ? false : "hidden"} animate="show">
    {info.banner && <motion.p className="tf-info-banner" variants={INFO_ITEM}>{info.banner}</motion.p>}
    {info.type === "stat-rows" && <div className="tf-stat-rows">
      {statMeta.map((stat) => <motion.div key={stat.key} className="tf-stat-row" variants={INFO_ITEM} style={{ "--tf-stat": stat.color, "--tf-stat-soft": stat.soft }}>
        <img src={stat.icon} alt="" />
        <div className="tf-stat-name"><b data-stat-plain="">{stat.label}</b><small>{STAT_TAGLINES[stat.key]}</small></div>
        <ul>{STAT_PER_POINT[stat.key].map((effect) => <li key={effect}>{effect}</li>)}</ul>
      </motion.div>)}
    </div>}
    {info.type === "ranks" && <div className="tf-ranks">
      {info.items.map((item, index) => <motion.div key={item.rank} className="tf-rank" variants={INFO_ITEM} style={{ "--tf-rank-color": `hsl(${105 - index * 11} 62% 40%)` }}>
        <img src={getGradeImage(item.rank)} alt={`ระดับ ${item.rank}`} /><span>{item.value}</span>
      </motion.div>)}
    </div>}
    {info.type === "vertical" && <ol className="tf-vflow">
      {info.items.map((item, index) => <motion.li key={item.title} className={`tf-vflow-item is-${item.accent || "green"}${item.optional ? " is-optional" : ""}`} variants={INFO_ITEM}>
        {index > 0 && <span className="tf-vflow-arrow" aria-hidden="true"><ArrowDown size={22} /></span>}
        <div className="tf-vflow-box">
          <b>{item.title}</b>
          {item.cmd && <code>{item.cmd}</code>}
          {item.tag && <small>{item.tag}</small>}
          {item.text && <p>{item.text}</p>}
        </div>
      </motion.li>)}
    </ol>}
    {info.type === "flowchart" && <div className="tf-flowchart">
      {Array.from({ length: Math.ceil(info.items.length / (info.perRow || 4)) }, (_, rowIndex) => info.items.slice(rowIndex * (info.perRow || 4), (rowIndex + 1) * (info.perRow || 4))).map((row, rowIndex) => <div key={rowIndex} className="tf-flow-block">
        {rowIndex > 0 && <span className="tf-flow-down" aria-hidden="true"><ArrowDown size={26} /></span>}
        <div className="tf-flow-row">
          {row.map((item, index) => {
            const Icon = INFO_ICONS[item.icon] ?? Sparkles;
            return <motion.div key={item.title} className={`tf-flow-step is-${item.accent || "green"}${item.optional ? " is-optional" : ""}`} variants={INFO_ITEM}>
              {index > 0 && <span className="tf-flow-arrow" aria-hidden="true"><ArrowRight size={24} /></span>}
              <div className="tf-flow-head"><span className="tf-flow-icon"><Icon size={22} aria-hidden="true" /></span><small>{item.tag}</small></div>
              <h4>{item.title}</h4>
              {item.cmd && <code>{item.cmd}</code>}
              <p>{item.text}</p>
            </motion.div>;
          })}
        </div>
      </div>)}
    </div>}
    {info.type === "rows" && <div className="tf-info-rows">
      {info.items.map((item) => {
        const Icon = INFO_ICONS[item.icon] ?? Sparkles;
        return <motion.div key={item.title} className={`tf-info-row is-${item.accent || "green"}`} variants={INFO_ITEM}>
          {item.skillIcon ? <div className="tf-info-skill-icon skill-icon-box">{getSkillIcon(item.skillIcon)}</div> : <div className="tf-info-icon"><Icon size={26} aria-hidden="true" /></div>}
          <div className="tf-info-row-main"><small>{item.tag}</small><h4>{item.title}</h4></div>
          <div className="tf-info-row-body">{item.value && <strong className="tf-info-value">{item.value}</strong>}<div className="tf-info-row-text"><p>{item.text}</p>{item.list && <ul className="tf-info-list">{item.list.map(([label, value]) => <li key={label}><span>{label}</span><b>{value}</b></li>)}</ul>}</div></div>
        </motion.div>;
      })}
    </div>}
    {info.type !== "ranks" && info.type !== "rows" && info.type !== "flowchart" && info.type !== "vertical" && info.type !== "stat-rows" && <div className="tf-info-grid" style={{ "--tf-info-count": info.items.length }}>
      {info.items.map((item, index) => {
        const Icon = INFO_ICONS[item.icon] ?? Sparkles;
        return <motion.div key={item.title} className={`tf-info-card is-${item.accent || "green"}`} variants={INFO_ITEM}>
          {isFlow && index > 0 && <span className="tf-info-arrow" aria-hidden="true"><ArrowRight size={22} /></span>}
          {item.image ? <div className="tf-info-portrait"><img src={item.image} alt="" loading="lazy" /></div> : <div className="tf-info-icon"><Icon size={28} aria-hidden="true" /></div>}
          <small>{item.tag}</small>
          <h4>{item.title}</h4>
          {item.value && <strong className="tf-info-value">{item.value}</strong>}
          <p>{item.text}</p>
        </motion.div>;
      })}
    </div>}
  </motion.div>;
}

function StepIllustration({ image }) {
  return <figure className={`tf-figure${image.small ? " is-small" : ""}`}>
    <img src={image.src} alt={image.alt || ""} />
    {image.caption && <figcaption>{image.caption}</figcaption>}
  </figure>;
}

function FactCards({ facts }) {
  return <div className="tf-facts">
    {facts.map((fact) => <motion.div key={fact.title} variants={REVEAL_ITEM} className="tf-fact">
      <h4>{fact.title}</h4>
      <p>{fact.text}</p>
    </motion.div>)}
  </div>;
}

/* One step on the full-screen player. Remounted per step (keyed by step.id) so the narrator restarts.
   Title and illustration show at once; facts, labs and quizzes animate in after the narrator finishes. */
function LessonStep({ collapsed, onCollapse, step, steps, stepIndex, stepCount, passed, config, maxStat, onStep, onPass, onFinish, onTerm }) {
  const Lab = step.widget ? LABS[step.widget] : null;
  const questId = step.quest || null;
  const quizPassed = step.quiz ? passed.has(step.quiz.id) : questId ? passed.has(questId) : true;
  const gated = Boolean(step.gate);
  useEffect(() => {
    if (!questId) return undefined;
    const handler = (event) => { if (event.detail === questId) onPass(questId); };
    window.addEventListener(QUEST_DONE_EVENT, handler);
    return () => window.removeEventListener(QUEST_DONE_EVENT, handler);
  }, [questId, onPass]);
  const [raceReady, setRaceReady] = useState(false);
  useEffect(() => {
    if (!gated) return undefined;
    const handler = (event) => setRaceReady(Boolean(event.detail));
    window.addEventListener(RACE_READY_EVENT, handler);
    return () => window.removeEventListener(RACE_READY_EVENT, handler);
  }, [gated]);
  const startLocked = gated && !raceReady;
  const toggleDock = () => onCollapse(!collapsed);
  const isLast = stepIndex === stepCount - 1;
  const { parts, finished, skip } = useTypewriter(step.lines);
  const reduceMotion = useReducedMotion();
  const [picked, setPicked] = useState(null);
  const [checked, setChecked] = useState(false);
  // While the quiz is unanswered, the footer's "next" slot checks the answer (or retries after a wrong one).
  const quizWrong = Boolean(step.quiz) && !quizPassed && checked;
  const quizCheck = Boolean(step.quiz) && !quizPassed && !checked && (finished || picked !== null);
  const hasReveal = Boolean(step.facts?.length || Lab || step.quiz);
  // A step is reachable up to the first quiz the learner has not passed yet.
  const firstLocked = steps.findIndex((item) => (item.quiz && !passed.has(item.quiz.id)) || (item.quest && !passed.has(item.quest)));
  const reachable = firstLocked < 0 ? steps.length - 1 : firstLocked;
  const jump = (index) => { primeTypingSound(); onStep(index); };

  const next = () => {
    primeTypingSound();
    if (quizWrong) { setPicked(null); setChecked(false); return; }
    if (quizCheck) {
      skip();
      setChecked(true);
      if (picked === step.quiz.answer) onPass(step.quiz.id);
      return;
    }
    if (!finished) { skip(); return; }
    if (gated) { window.dispatchEvent(new Event("tf-start-race")); return; }
    if (isLast) onFinish();
    else onStep(stepIndex + 1);
  };

  return <>
    <div className="tf-stage">
      <div className="tf-stage-inner">
        <h3 id="training-step-title" className="tf-step-title">{step.title}</h3>
        {step.image && <StepIllustration image={step.image} />}
        {step.infographic && <StepInfographic info={step.infographic} />}
        {hasReveal && <motion.div className="tf-reveal" variants={REVEAL_CONTAINER} initial={reduceMotion ? false : "hidden"} animate="show">
          {step.facts?.length > 0 && !step.factsAfterLab && <FactCards facts={step.facts} />}
          {Lab && <motion.div variants={REVEAL_ITEM}><Lab config={config} maxStat={maxStat} onFinish={onFinish} /></motion.div>}
          {step.facts?.length > 0 && step.factsAfterLab && <FactCards facts={step.facts} />}
          {step.quiz && <motion.div variants={REVEAL_ITEM}><Quiz quiz={step.quiz} passed={quizPassed} picked={picked} checked={checked} onPick={setPicked} /></motion.div>}
        </motion.div>}
      </div>
    </div>
    <div className={`tf-dock${collapsed ? " is-collapsed" : ""}`}>
      <button type="button" className="tf-dock-toggle" onClick={toggleDock} aria-expanded={!collapsed} aria-label={collapsed ? "แสดงผู้ฝึกสอนและข้อความ" : "ซ่อนผู้ฝึกสอนและข้อความ"}>
        {collapsed ? <><ChevronUp size={18} aria-hidden="true" /> แสดงผู้ฝึกสอน</> : <><ChevronDown size={18} aria-hidden="true" /> ซ่อนแถบ</>}
      </button>
      {!collapsed && <div className="tf-dock-inner">
        <div className={`tf-coach${finished ? "" : " is-speaking"}`}>
          <img src={COACH_IMAGE} alt="" width="112" height="112" />
          <span>ผู้ฝึกสอน</span>
        </div>
        <div className="tf-bubble" onClick={skip}>
          <TypedLines parts={parts} lines={step.lines} onTerm={(key) => { skip(); onTerm(key); }} />
        </div>
      </div>}
      <footer className="tf-nav">
        <button type="button" className="training-secondary-btn" onClick={() => onStep(stepIndex - 1)} disabled={stepIndex === 0} aria-label="ย้อนกลับ"><ArrowLeft size={18} aria-hidden="true" /> <span className="tf-btn-label">ย้อนกลับ</span></button>
        <div className="tf-nav-mid">
          <nav className="tf-pager" aria-label="เลือกขั้นของบทเรียน">
            {steps.map((item, index) => <button key={item.id} type="button" title={index > reachable ? "ตอบ Quiz ก่อนหน้าให้ถูกต้องก่อน" : item.title}
              className={`${index === stepIndex ? "is-current " : ""}${index < stepIndex ? "is-before " : ""}${item.quiz ? "is-quiz" : ""}`}
              aria-current={index === stepIndex ? "step" : undefined} aria-label={`ขั้นที่ ${index + 1}: ${item.title}`}
              disabled={index > reachable || index === stepIndex} onClick={() => jump(index)}>{index + 1}</button>)}
          </nav>
          {finished && !quizPassed && <p className="training-nav-lock"><Lock size={16} aria-hidden="true" /> {questId ? "ทำภารกิจด้านบนให้ครบก่อนจึงไปต่อได้" : "ตอบ Quiz ให้ถูกต้องก่อนจึงไปต่อได้"}</p>}
        </div>
        {quizWrong || quizCheck
          ? <button type="button" className="training-primary-btn" onClick={next} disabled={quizCheck && picked === null} aria-label={quizWrong ? "ลองอีกครั้ง" : "ตรวจคำตอบ"}>
            {quizWrong ? <RotateCcw size={18} aria-hidden="true" /> : <ClipboardCheck size={18} aria-hidden="true" />}
            <span className="tf-btn-label">{quizWrong ? "ลองอีกครั้ง" : "ตรวจคำตอบ"}</span>
          </button>
          : <button type="button" className="training-primary-btn" onClick={next} disabled={finished && (!quizPassed || startLocked)} title={finished && startLocked ? "จัด Stats สกิล และ Zone ให้ครบก่อน" : undefined} aria-label={!finished ? "ข้ามข้อความ" : gated ? "เริ่มแข่ง Pre-Race" : isLast ? "จบบทเรียน" : "ถัดไป"}>
          <span className="tf-btn-label">{!finished ? "ข้ามข้อความ" : gated ? "เริ่มแข่ง Pre-Race" : isLast ? "จบบทเรียน" : "ถัดไป"}</span>
          {finished && gated ? <Flag size={18} aria-hidden="true" /> : finished && isLast ? <CheckCircle2 size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
        </button>}
      </footer>
    </div>
  </>;
}

const SPARK_COUNT = 14;
const SPARKS = Array.from({ length: SPARK_COUNT }, (_, index) => {
  const angle = (index / SPARK_COUNT) * Math.PI * 2;
  const distance = 120 + (index % 3) * 34;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, delay: (index % 5) * 0.04, size: 18 + (index % 3) * 6 };
});

function LessonCompleteModal({ lesson, nextLesson, onBack, onNext }) {
  const reduceMotion = useReducedMotion();
  return <motion.div className="tf-modal-backdrop" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.25 }}>
    <motion.div className="tf-modal" role="dialog" aria-modal="true" aria-labelledby="tf-complete-title"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.55, y: 40, rotate: -4 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: 20, transition: { duration: 0.2 } }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
      {!reduceMotion && <div className="tf-sparks" aria-hidden="true">
        {SPARKS.map((spark, index) => <motion.span key={index} className="tf-spark" style={{ fontSize: spark.size }}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.2 }} animate={{ opacity: [0, 1, 0], x: spark.x, y: spark.y, scale: [0.2, 1.1, 0.6] }}
          transition={{ duration: 1.1, delay: 0.25 + spark.delay, ease: "easeOut" }}>✦</motion.span>)}
      </div>}
      <motion.div className="tf-modal-icon" initial={reduceMotion ? false : { scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 12, delay: 0.15 }}>
        <Trophy size={48} aria-hidden="true" />
      </motion.div>
      <motion.h3 id="tf-complete-title" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.35 }}>ยินดีด้วย ฝึกบทนี้จบแล้ว</motion.h3>
      <motion.p className="tf-modal-lesson" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.35 }}>{lesson.title}</motion.p>
      <motion.p className="tf-modal-note" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.35 }}>
        {nextLesson ? `บทถัดไป: ${nextLesson.title}` : "คุณเรียนครบทุกบทของหลักสูตรแล้ว"}
      </motion.p>
      <motion.div className="tf-modal-actions" initial={reduceMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.35 }}>
        <button type="button" className="training-secondary-btn" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> ย้อนกลับ</button>
        {nextLesson
          ? <button type="button" className="training-primary-btn" onClick={onNext} autoFocus>ไปต่อ <ArrowRight size={18} aria-hidden="true" /></button>
          : <button type="button" className="training-primary-btn" onClick={onBack} autoFocus>จบหลักสูตร <CheckCircle2 size={18} aria-hidden="true" /></button>}
      </motion.div>
    </motion.div>
  </motion.div>;
}

function TermModal({ term, onClose }) {
  const entry = GLOSSARY[term];
  const reduceMotion = useReducedMotion();
  if (!entry) return null;
  return <motion.div className="tf-modal-backdrop" initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.2 }} onClick={onClose}>
    <motion.div className="tf-modal tf-term-modal" role="dialog" aria-modal="true" aria-labelledby="tf-term-title" onClick={(event) => event.stopPropagation()}
      initial={reduceMotion ? false : { opacity: 0, scale: 0.85, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 12, transition: { duration: 0.15 } }} transition={{ type: "spring", stiffness: 320, damping: 24 }}>
      <small className="tf-term-tag">คำศัพท์</small>
      <h3 id="tf-term-title">{entry.pack && <i className="tf-term-ring" data-pack={entry.pack} aria-hidden="true" />}{entry.label}</h3>
      <p className="tf-term-summary">{entry.summary}</p>
      <ul>{entry.points.map((point) => <li key={point}>{point}</li>)}</ul>
      <button type="button" className="training-primary-btn" onClick={onClose} autoFocus>เข้าใจแล้ว</button>
    </motion.div>
  </motion.div>;
}

function LessonPlayer({ lesson, lessonIndex, stepIndex, passed, config, maxStat, celebrating, nextLesson, onStep, onPass, onExit, onFinish, onNext }) {
  const [dockCollapsed, setDockCollapsed] = useState(false); // the trainer bar always starts open when a lesson starts
  const step = lesson.steps[stepIndex];
  const quizCount = lesson.steps.filter((item) => item.quiz).length;
  const [term, setTerm] = useState(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    // Esc closes the open keyword modal first; only a second press leaves the lesson.
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      // A practice modal (skill equip / zone editor) handles Esc itself.
      if (document.querySelector("[data-ui-dialog], .skill-equip-modal, .tf-rs")) return;
      if (term) setTerm(null);
      else onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit, term]);

  return createPortal(
    <section className="training-page tf-root" role="dialog" aria-modal="true" aria-labelledby="training-step-title">
      <header className="tf-head">
        <button type="button" className="training-ghost-btn" onClick={onExit} aria-label="ออกจากบทเรียน" title="ออกจากบทเรียน"><ArrowLeft size={16} aria-hidden="true" /> <span className="tf-btn-label">ออกจากบทเรียน</span></button>
        <div className="tf-head-title"><small>บทที่ {lessonIndex + 1} · {quizCount} Quiz</small><h2>{lesson.title}</h2></div>
        <div className="training-step-count" aria-label={`ขั้นที่ ${stepIndex + 1} จาก ${lesson.steps.length}`}>{stepIndex + 1} / {lesson.steps.length}</div>
      </header>
      <div className="training-progress tf-progress" role="progressbar" aria-valuemin={1} aria-valuemax={lesson.steps.length} aria-valuenow={stepIndex + 1}>
        {lesson.steps.map((item, index) => <i key={item.id} className={index < stepIndex ? "is-done" : index === stepIndex ? "is-current" : ""} />)}
      </div>
      <LessonStep key={step.id} collapsed={dockCollapsed} onCollapse={setDockCollapsed} step={step} steps={lesson.steps} stepIndex={stepIndex} stepCount={lesson.steps.length} passed={passed} config={config} maxStat={maxStat} onStep={(index) => { setDockCollapsed(false); onStep(index); }} onPass={onPass} onFinish={onFinish} onTerm={setTerm} />
      <AnimatePresence>
        {term && <TermModal key="term" term={term} onClose={() => setTerm(null)} />}
        {celebrating && <LessonCompleteModal key="complete" lesson={lesson} nextLesson={nextLesson} onBack={onExit} onNext={onNext} />}
      </AnimatePresence>
    </section>,
    document.body,
  );
}

function CourseMap({ course, progress, onStart, onReset, onNavigate }) {
  const completedCount = course.filter((lesson) => progress.completed.includes(lesson.id)).length;
  const percent = Math.round((completedCount / course.length) * 100);
  const allDone = completedCount === course.length;
  const resumeLesson = progress.resume && course.find((lesson) => lesson.id === progress.resume.lesson);
  return <div className="training-map">
    <section className="training-hero">
      <Coach lines={[
        "สวัสดี ยินดีต้อนรับสู่หลักสูตรเริ่มต้นของ Tracen Academy ที่นี่คุณลองระบบก่อนลงสนามจริง เรียนรู้พื้นฐานของ Stats, Skills และ Zone เพื่อให้คุณพร้อมแข่งได้อย่างมั่นใจ",
        "บทเรียนทั้งหมดอิงจากกติกาการแข่งจริง มีห้องทดลองให้ลองมือ และมี Quiz เป็นช่วง ๆ เรียนตามลำดับหรือเลือกบทที่อยากทบทวนก็ได้",
      ]} />
      <div className="training-hero-side">
        <div className="training-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="ความคืบหน้าของหลักสูตร">
          <div><strong>{completedCount} / {course.length}</strong><span>บทเรียนที่จบแล้ว</span></div>
          <i><b style={{ width: `${percent}%` }} /></i>
        </div>
        {resumeLesson && !allDone && <button type="button" className="training-primary-btn" onClick={() => onStart(resumeLesson.id, progress.resume.step)}><span className="training-btn-label">เริ่มเรียนต่อ</span> <ChevronRight size={18} aria-hidden="true" /></button>}
        {!resumeLesson && !allDone && <button type="button" className="training-primary-btn" onClick={() => onStart(course[0].id, 0)}>เริ่มเรียนบทแรก <ChevronRight size={18} aria-hidden="true" /></button>}
      </div>
    </section>

    {allDone && <section className="training-complete" aria-label="จบหลักสูตร">
      <Trophy size={34} aria-hidden="true" />
      <div><h3>จบหลักสูตรเริ่มต้นแล้ว</h3><p>คุณพร้อมลงสนามจริงแล้ว ลองอ่านรายละเอียดเต็มของระบบแข่งต่อ หรือกลับมาทบทวนบทไหนก็ได้</p></div>
      <button type="button" className="training-secondary-btn" onClick={() => onNavigate?.("system/stats-skills-zone")}>อ่านคู่มือระบบแข่งฉบับเต็ม</button>
    </section>}

    <ol className="training-lessons">
      {course.map((lesson, index) => {
        const done = progress.completed.includes(lesson.id);
        const quizSteps = lesson.steps.filter((step) => step.quiz);
        const passedCount = quizSteps.filter((step) => progress.passed.includes(step.quiz.id)).length;
        const started = passedCount > 0 || progress.resume?.lesson === lesson.id;
        return <li key={lesson.id} className={`training-lesson${done ? " is-done" : ""}`}>
          <span className="training-lesson-number">{done ? <CheckCircle2 size={26} aria-hidden="true" /> : index + 1}</span>
          <div className="training-lesson-body">
            <h3><span className="training-lesson-chapter">บทที่ {index + 1}</span> {lesson.title}</h3>
            <p>{lesson.summary}</p>
            <div className="training-lesson-meta"><span>{lesson.steps.length} ขั้น</span><span>Quiz {passedCount}/{quizSteps.length}</span><span className={`training-status${done ? " is-done" : started ? " is-active" : ""}`}>{done ? "เรียนจบแล้ว" : started ? "กำลังเรียน" : "ยังไม่เริ่ม"}</span></div>
          </div>
          <button type="button" className={done ? "training-secondary-btn" : "training-primary-btn"} onClick={() => onStart(lesson.id, !done && progress.resume?.lesson === lesson.id ? progress.resume.step : 0)}>{done ? "ทบทวน" : started ? "เรียนต่อ" : "เริ่มเรียน"}</button>
        </li>;
      })}
    </ol>
    {completedCount > 0 && <button type="button" className="training-text-btn" onClick={onReset}><RotateCcw size={15} aria-hidden="true" /> ล้างความคืบหน้าและเริ่มใหม่</button>}
  </div>;
}

function TrainingCourse({ userId, avatarSrc, onNavigate }) {
  const { config } = useGameConfig();
  const maxStat = config?.max_core_stat ?? rules.maxCoreStats.main;
  const course = useMemo(() => buildCourse({ maxStat }), [maxStat]);
  const [progress, setProgress] = useState(() => loadProgress(userId));
  const [active, setActive] = useState(null);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    try { window.localStorage.setItem(storageKey(userId), JSON.stringify(progress)); } catch { /* storage may be unavailable */ }
  }, [progress, userId]);

  const passedSet = useMemo(() => new Set(progress.passed), [progress.passed]);
  const lessonIndex = active ? course.findIndex((lesson) => lesson.id === active.lesson) : -1;
  const lesson = lessonIndex >= 0 ? course[lessonIndex] : null;

  const start = useCallback((lessonId, step = 0) => {
    const target = course.find((item) => item.id === lessonId);
    if (!target) return;
    primeTypingSound();
    setActive({ lesson: lessonId, step: Math.max(0, Math.min(step, target.steps.length - 1)) });
    window.scrollTo?.(0, 0);
  }, [course]);

  const goStep = (step) => {
    if (!lesson) return;
    const next = Math.max(0, Math.min(step, lesson.steps.length - 1));
    setActive({ lesson: lesson.id, step: next });
    setProgress((current) => current.completed.includes(lesson.id) ? current : { ...current, resume: { lesson: lesson.id, step: next } });
    window.scrollTo?.(0, 0);
  };
  const pass = (quizId) => setProgress((current) => current.passed.includes(quizId) ? current : { ...current, passed: [...current.passed, quizId] });
  const exit = useCallback(() => {
    setCelebrating(false);
    setActive(null);
    window.scrollTo?.(0, 0);
  }, []);
  const finish = () => {
    if (!lesson) return;
    setProgress((current) => ({
      ...current,
      completed: current.completed.includes(lesson.id) ? current.completed : [...current.completed, lesson.id],
      resume: current.resume?.lesson === lesson.id ? null : current.resume,
    }));
    setCelebrating(true);
  };
  const nextLesson = lessonIndex >= 0 ? course[lessonIndex + 1] ?? null : null;
  const goNext = () => {
    setCelebrating(false);
    if (nextLesson) start(nextLesson.id, 0);
    else exit();
  };
  const reset = () => {
    if (window.confirm("ล้างความคืบหน้าของหลักสูตรทั้งหมดและเริ่มใหม่?")) setProgress(EMPTY_PROGRESS);
  };

  return <TrainingAvatarContext.Provider value={avatarSrc || ""}><main className="training-page">
    {!lesson && <header className="training-heading">
      <h1><span className="training-gem" aria-hidden="true">✦</span> TRAINING <span className="training-gem" aria-hidden="true">✦</span></h1>
      <p>หลักสูตรฝึกซ้อมสำหรับผู้เล่นใหม่</p>
    </header>}
    {lesson
      ? <LessonPlayer key={lesson.id} lesson={lesson} lessonIndex={lessonIndex} stepIndex={active.step} passed={passedSet} config={config} maxStat={maxStat} celebrating={celebrating} nextLesson={nextLesson} onStep={goStep} onPass={pass} onExit={exit} onFinish={finish} onNext={goNext} />
      : <CourseMap course={course} progress={progress} onStart={start} onReset={reset} onNavigate={onNavigate} />}
  </main></TrainingAvatarContext.Provider>;
}

// Keyed by user so progress and the open lesson reset cleanly when the account changes.
export default function TrainingPage({ userId, avatarSrc, onNavigate }) {
  return <TrainingCourse key={userId || "guest"} userId={userId} avatarSrc={avatarSrc} onNavigate={onNavigate} />;
}
