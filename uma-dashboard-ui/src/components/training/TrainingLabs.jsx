import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import rules from "../../data/systemGuideRules.json";
import { statMeta } from "../../data/statMeta";
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { RUNNING_STYLES } from "../../data/systemGuide";
import { raceImageMap } from "../../utils/raceSchedule";
import RacePositionTrack from "../RacePositionTrack";
import { getSkillIcon } from "../../utils/getSkillIcon";
import { PRACTICE_SKILLS } from "../../data/practiceSkills";
import RealSkillCard from "./RealSkillCard";
import { effectText, triggerText } from "../../utils/skillText";
import { roundLikePython } from "../../utils/witMana";
import { useTrainingAvatar } from "./TrainingAvatar";
import "../../styles/raceReplayPage.css";
import {
  DISTANCE_LABELS, PATH_INFO, PRACTICE_STAT_POOL, RANKS, TRACK_LABELS, ZONE_FIELDS,
  aptitudePercent, formatNumber, getRace, manaRegen, phaseOf, rerollThreshold, routeCost,
  startingMana, startingStamina, turnCost, zoneEffect,
} from "../../data/trainingCourse";

const LANES = [1, 2, 3, 4, 5, 6];

function RacePicker({ raceId, onChange }) {
  return <div className="training-race-picker" role="group" aria-label="เลือกสนามตัวอย่าง">
    {rules.raceExamples.map((race) => <button type="button" key={race.id} className={race.id === raceId ? "is-selected" : ""} aria-pressed={race.id === raceId} onClick={() => onChange(race.id)}>
      <img src={raceImageMap[race.id]} alt="" loading="lazy" />
      <span>{race.name}</span>
    </button>)}
  </div>;
}

function RankPills({ label, value, onChange }) {
  return <div className="training-rank-pills" role="radiogroup" aria-label={label}>
    {RANKS.map((rank) => <button type="button" role="radio" aria-checked={rank === value} className={rank === value ? "is-selected" : ""} key={rank} onClick={() => onChange(rank)}>{rank}</button>)}
  </div>;
}

/* ---- Lesson 1: stat allocation, mirrors EditStatsModal ---- */
export function StatLab({ config, maxStat }) {
  const [values, setValues] = useState({ speed: 1, stamina: 1, power: 1, gut: 1, wit: 1 });
  const used = Object.values(values).reduce((sum, value) => sum + value, 0);
  const left = PRACTICE_STAT_POOL - used;
  const setStat = (key, raw) => {
    const current = values[key];
    const ceiling = Math.min(maxStat, current + left);
    const next = Math.max(1, Math.min(Number(raw) || 1, ceiling));
    if (next !== current) setValues((previous) => ({ ...previous, [key]: next }));
  };
  return <div className="training-lab">
    <div className="training-lab-head">
      <div className="training-points" aria-live="polite"><span>แต้มฝึกคงเหลือ</span><strong>{left}</strong><em>/ {PRACTICE_STAT_POOL}</em></div>
      <button type="button" className="training-ghost-btn" onClick={() => setValues({ speed: 1, stamina: 1, power: 1, gut: 1, wit: 1 })}>รีเซ็ตทุกค่าเป็น 1</button>
    </div>
    <div className="training-stat-list">
      {statMeta.map(({ key, label, icon, color, soft, effects }) => <div className="training-stat-row" key={key} style={{ "--stat-color": color, "--stat-soft": soft }}>
        <span className="training-stat-icon"><img src={icon} alt="" /></span>
        <div className="training-stat-main">
          <div className="training-stat-top"><strong>{label}</strong><b>{values[key]}</b></div>
          <input type="range" min={1} max={maxStat} step={1} value={values[key]} aria-label={`${label} ${values[key]}`} onChange={(event) => setStat(key, event.target.value)} />
          <ul>{[...effects(values[key], config), ...(key === "speed" ? [`เพิ่มเพดานความเร็วสูงสุด +${values[key]} (ก่อนคูณความถนัด Distance)`] : [])].map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      </div>)}
    </div>
    {left === 0 && <p className="training-hint">แต้มหมดแล้ว ถ้าอยากเพิ่มค่าอื่น ต้องลดบางค่าลงก่อน เหมือนในหน้าปรับค่าสถานะจริง</p>}
  </div>;
}

/* ---- Lesson 2: which aptitudes apply to a race ---- */
export function AptitudeLab() {
  const [raceId, setRaceId] = useState("TakarazukaKinen");
  const [styleId, setStyleId] = useState("Pace");
  const [ranks, setRanks] = useState({ track: "C", distance: "B", style: "A" });
  const race = getRace(raceId);
  const style = RUNNING_STYLES.find((item) => item.id === styleId);
  const otherTrack = race.track === "turf" ? "dirt" : "turf";
  const otherDistances = Object.keys(DISTANCE_LABELS).filter((key) => key !== race.distanceType);
  const setRank = (key, rank) => setRanks((previous) => ({ ...previous, [key]: rank }));
  return <div className="training-lab">
    <RacePicker raceId={raceId} onChange={setRaceId} />
    <div className="training-style-picker" role="group" aria-label="เลือกสายวิ่ง">
      {RUNNING_STYLES.map((item) => <button type="button" key={item.id} className={item.id === styleId ? "is-selected" : ""} style={{ "--style-color": item.color }} aria-pressed={item.id === styleId} onClick={() => setStyleId(item.id)}><strong>{item.id}</strong><span>{item.thai}</span></button>)}
    </div>
    <div className="training-apt-grid">
      <div className="training-apt-card">
        <small>Track</small><h4>{TRACK_LABELS[race.track]}</h4>
        <RankPills label="ระดับความถนัด Track" value={ranks.track} onChange={(rank) => setRank("track", rank)} />
        <p>ความเร่งต่อครั้ง <b>+{aptitudePercent(ranks.track)}%</b></p>
      </div>
      <div className="training-apt-card">
        <small>Distance</small><h4>{DISTANCE_LABELS[race.distanceType]} · {formatNumber(race.course.distance_m)} m</h4>
        <RankPills label="ระดับความถนัด Distance" value={ranks.distance} onChange={(rank) => setRank("distance", rank)} />
        <p>Speed สำหรับเพดาน <b>+{aptitudePercent(ranks.distance)}%</b> · คะแนนรวมในเทิร์น <b>+{aptitudePercent(ranks.distance)}%</b></p>
      </div>
      <div className="training-apt-card" style={{ "--style-color": style.color }}>
        <small>Style</small><h4>{style.id} · {style.thai}</h4>
        <RankPills label="ระดับความถนัด Style" value={ranks.style} onChange={(rank) => setRank("style", rank)} />
        <p>Mana ที่ฟื้นและเกณฑ์ Reroll <b>+{aptitudePercent(ranks.style)}%</b></p>
      </div>
    </div>
    <p className="training-muted-line">ไม่มีผลในสนามนี้: Track {TRACK_LABELS[otherTrack]} · Distance {otherDistances.map((key) => DISTANCE_LABELS[key]).join(", ")} · Style อื่นนอกจาก {style.id}</p>
  </div>;
}

/* ---- Lesson 4, page 1: one real course laid out like the race detail page (Phase rows of turn cards) ---- */
const PATH_COLOR = { 1: "straight", 2: "curve", 3: "uphill", 4: "downhill" };
const PHASE_NAMES = ["Start", "Mid", "Late", "Last Spurt"];

export function CourseRouteLab() {
  const [raceId, setRaceId] = useState("TakarazukaKinen");
  const race = getRace(raceId);
  const phases = PHASE_NAMES.map((label, index) => ({
    label, phase: index + 1,
    turns: race.path.map((pathId, turnIndex) => ({ pathId, turn: turnIndex + 1 })).filter((item) => phaseOf(item.turn, race.turns) === index + 1),
  }));
  return <div className="training-lab tf-course-route">
    <RacePicker raceId={raceId} onChange={setRaceId} />
    <div className="tf-course-stats" aria-label="ข้อมูลสนาม">
      <div><span>สนามแข่ง</span><strong>{race.name}</strong></div>
      <div><span>Track</span><strong>{TRACK_LABELS[race.track]}</strong></div>
      <div><span>Distance</span><strong>{DISTANCE_LABELS[race.distanceType]} · {formatNumber(race.course.distance_m)} m</strong></div>
      <div><span>จำนวนเทิร์น</span><strong>{race.turns}</strong></div>
    </div>
    <div className="tf-course-phases" aria-label={`เส้นทางการแข่งขัน ${race.name}`}>
      {phases.map(({ phase, label, turns }) => <div className={`tf-course-phase phase-${phase}`} key={phase}>
        <div className="tf-course-phase-label"><span>PHASE {phase}</span><strong>{label}</strong></div>
        <div className="tf-course-turns" style={{ "--turn-count": turns.length }}>
          {turns.map(({ pathId, turn }) => <div className={`tf-course-turn is-${PATH_COLOR[pathId]}`} key={turn}>
            <span>TURN {String(turn).padStart(2, "0")}</span>
            <img src={RACE_PATH_ICONS[pathId]} alt="" />
            <strong>{PATH_INFO[pathId].label}</strong>
          </div>)}
        </div>
      </div>)}
    </div>
  </div>;
}

/* ---- Lesson 3: total Stamina for a whole race, based on 100 per turn ---- */
const ROUTE_BASE_COST = 100;
const staminaMeta = statMeta.find((item) => item.key === "stamina");
export function RouteLab({ maxStat }) {
  const [raceId, setRaceId] = useState("YasudaKinen");
  const [stamina, setStamina] = useState(Math.min(3, maxStat));
  const race = getRace(raceId);
  const rows = useMemo(() => {
    // Every turn is based on 100 Stamina, then multiplied by the path type (turn 1 is always 100).
    const costs = race.path.map((pathId, index) => (index === 0 ? ROUTE_BASE_COST : ROUTE_BASE_COST * PATH_INFO[pathId].multiplier));
    return race.path.map((pathId, index) => {
      const spent = costs.slice(0, index).reduce((sum, value) => sum + value, 0);
      const before = Math.max(0, startingStamina(stamina) - spent);
      return { turn: index + 1, pathId, cost: costs[index], phase: phaseOf(index + 1, race.turns), remaining: Math.max(0, before - costs[index]), short: before < costs[index] };
    });
  }, [race, stamina]);
  const total = rows.reduce((sum, row) => sum + row.cost, 0);
  const start = startingStamina(stamina);
  const firstShort = rows.find((row) => row.short);
  return <div className="training-lab">
    <RacePicker raceId={raceId} onChange={setRaceId} />
    <div className="tf-route-top">
      <div className="tf-speed-sliders is-single">
        <label style={{ "--tf-stat": staminaMeta.color }}>
          <span><img src={staminaMeta.icon} alt="" /><b>ค่า Stamina</b><em>{stamina}</em></span>
          <input type="range" className="stat-slider" min={1} max={maxStat} step={1} value={stamina} aria-label={`Stamina ${stamina}`}
            style={{ "--pct": `${maxStat > 1 ? ((stamina - 1) / (maxStat - 1)) * 100 : 0}%`, "--stat-color": staminaMeta.color }} onChange={(event) => setStamina(Number(event.target.value))} />
          <small>Stamina เริ่มต้นของสาวม้า {formatNumber(start)}</small>
        </label>
      </div>
      <div className="tf-route-stat" style={{ "--tf-stat": staminaMeta.color }}>
        <span><img src={staminaMeta.icon} alt="" /><b>Stamina ที่ต้องใช้ทั้งสนาม</b></span>
        <em>{formatNumber(total)}</em>
        <small>รวมทุก {race.turns} เทิร์น</small>
      </div>
      <div className={`tf-route-stat${firstShort ? " is-short" : " is-ok"}`} style={{ "--tf-stat": staminaMeta.color }}>
        <span><img src={staminaMeta.icon} alt="" /><b>Stamina ที่เหลือเมื่อถึงเส้นชัย</b></span>
        <em>{formatNumber(Math.max(0, start - total))}</em>
        <small>{firstShort ? `หมดตั้งแต่เทิร์น ${firstShort.turn}` : "พอวิ่งจนจบสนาม"}</small>
      </div>
    </div>
    <p className={`training-muted-line tf-route-note${firstShort ? " is-short" : ""}`} aria-live="polite">{firstShort ? `Stamina ไม่พอจ่ายตั้งแต่เทิร์น ${firstShort.turn} จะเกิด Fatigue ลองเพิ่มค่า Stamina` : "Stamina พอตลอดสนามในตัวอย่างนี้ (คิดต้นทุนเทิร์นละ 100 ยังไม่รวม Draft แดดจัด และโบนัส Guts)"}</p>
    <div className="training-turn-strip is-rows-4" aria-label={`เส้นทาง ${race.name}`}>
      {rows.map((row) => <div key={row.turn} className={`is-path-${row.pathId}${row.short ? " is-short" : ""}`}>
        <small>เทิร์น {row.turn} · P{row.phase}</small>
        <img src={RACE_PATH_ICONS[row.pathId]} alt="" />
        <span>{PATH_INFO[row.pathId].label}</span>
        <strong>{row.cost === 0 ? "0" : `−${row.cost}`}</strong>
        <em>Stamina เหลือ {formatNumber(row.remaining)}</em>
      </div>)}
    </div>
  </div>;
}

/* ---- Lesson 3: lane x path cost table ---- */
function LaneCosts({ lane, setLane }) {
  return <>
    <div className="training-lane-map is-wide" role="radiogroup" aria-label="เลือกเลน">
      <span>วงใน</span>
      {LANES.map((number) => <button type="button" role="radio" aria-checked={number === lane} className={number === lane ? "is-selected" : ""} key={number} onClick={() => setLane(number)}><b>เลน {number}</b><em>{rules.laneCosts[number]} STA</em></button>)}
      <span>วงนอก</span>
    </div>
    <div className="training-lane-costs" aria-live="polite">
      {Object.values(PATH_INFO).map((path) => <div key={path.id}><img src={RACE_PATH_ICONS[path.id]} alt="" /><span>{path.label}</span><strong>{turnCost(lane, path.id, 2)} STA</strong></div>)}
    </div>
    <p className="training-muted-line">Stamina ที่ต้องใช้ในเลน {lane} ตั้งแต่เทิร์น 2 เป็นต้นไป · Draft ลดต้นทุนอีก {Math.round((1 - rules.draftFactor) * 100)}%</p>
  </>;
}

/* ---- Draft: a step-by-step replay of the moments that create (and break) a Draft ---- */
const DRAFT_STEPS = [
  { gap: 70, lane: 3, title: "คู่แข่งนำอยู่ไกล", text: "คู่แข่งอยู่เลนเดียวกันแต่นำห่างเกินระยะ In Pack Draft ยังไม่ทำงาน" },
  { gap: 45, lane: 3, title: "กำลังไล่ตาม", text: "คุณวิ่งไล่ตามในเลนเดียวกัน ระยะห่างค่อย ๆ แคบลง แต่ยังไม่เข้าระยะ In Pack" },
  { gap: 20, lane: 3, title: "เข้าระยะ In Pack", text: "คู่แข่งนำหน้าในเลนเดียวกันและอยู่ในระยะ In Pack Draft ทำงาน ลด Stamina 10%" },
  { gap: 20, lane: 5, title: "คู่แข่งย้ายเลน", text: "คู่แข่งเปลี่ยนไปเลน 5 คุณไม่ได้ตามหลังในเลนเดียวกันแล้ว Draft หายไป" },
];

/* Manual step index for the replay labs: the learner moves through the scenes with Back / Next. */
function useStepper(count) {
  const [index, setIndex] = useState(0);
  return {
    index, count, atStart: index === 0, atEnd: index >= count - 1,
    next: () => setIndex((value) => Math.min(count - 1, value + 1)),
    prev: () => setIndex((value) => Math.max(0, value - 1)),
    replay: () => setIndex(0),
  };
}

function StepperControls({ stepper }) {
  return <div className="tf-draft-controls">
    <button type="button" className="training-secondary-btn" onClick={stepper.prev} disabled={stepper.atStart}><ArrowLeft size={16} aria-hidden="true" /> ก่อนหน้า</button>
    <button type="button" className="training-primary-btn" onClick={stepper.next} disabled={stepper.atEnd}>ขั้นถัดไป <ArrowRight size={16} aria-hidden="true" /></button>
    <button type="button" className="training-ghost-btn" onClick={stepper.replay} disabled={stepper.atStart}><RotateCcw size={16} aria-hidden="true" /> เริ่มใหม่</button>
  </div>;
}

export function DraftLab() {
  const myAvatar = useTrainingAvatar();
  const range = rules.packRange;
  const youScore = 100;
  const youLane = 3;
  const stepper = useStepper(DRAFT_STEPS.length);
  const { index } = stepper;
  const step = DRAFT_STEPS[index];
  const drafting = step.lane === youLane && step.gap > 0 && step.gap <= range;
  const base = rules.laneCosts[youLane];
  const cost = drafting ? Math.round(base * rules.draftFactor) : base;
  const players = useMemo(() => [
    { id: "you", name: "คุณ", current_lane: youLane, running_style: "pace", display_number: 1, progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(youScore))), pack_state: "out", track_avatar: myAvatar || mobImage("pace") },
    { id: "rival", name: "คู่แข่ง", current_lane: step.lane, running_style: "front", display_number: 2, progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(youScore + step.gap))), pack_state: "out", track_avatar: mobImage("front") },
  ], [step, myAvatar]);
  return <div className="training-lab tf-pack-lab tf-draft-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={players} currentUserId="you" label="จำลองเหตุการณ์ที่ทำให้เกิด Draft" />
      </div>
    </div>
    <div className={`tf-pack-result ${drafting ? "is-in" : "is-out"}`} aria-live="polite">
      <strong>{index + 1}/{DRAFT_STEPS.length} · {step.title} · {drafting ? `Draft ใช้ ${cost} STA (ปกติ ${base})` : `ไม่มี Draft ใช้ ${cost} STA`}</strong>
      <span>{step.text}</span>
    </div>
    <StepperControls stepper={stepper} />
  </div>;
}

/* ---- Blocked: a step-by-step replay of running past rivals in your own lane ---- */
const BLOCK_RUN = 36;
const BLOCKED_STEPS = [
  { lane: 3, you: 100, title: "คู่แข่งอยู่ข้างหน้าในเลนเดียวกัน", text: "มีคู่แข่ง 2 คนอยู่ข้างหน้าคุณในเลน 3 เทิร์นนี้คุณจะ Run ได้ +36" },
  { lane: 3, you: 100 + BLOCK_RUN, title: "คะแนนพาวิ่งผ่านทั้งสองคน", text: "คะแนนรวมในเทิร์น +36 จะพาคุณวิ่งผ่านคู่แข่งทั้ง 2 คนที่อยู่เลนเดียวกัน" },
  { lane: 3, you: 129, blocked: true, title: "ถูกบัง: โทษ Blocked 20%", text: "10% ต่อคนที่วิ่งผ่าน 2 คน = 20% (ยังไม่หัก Power) คะแนนเหลือ +29 คุณถูกหน่วงไว้หลังคู่แข่งคนหน้า" },
  { lane: 5, you: 100 + BLOCK_RUN, title: "ทางหลีก: ย้ายไปเลนอื่นก่อน", text: "ถ้าย้ายไปเลน 5 ล่วงหน้า คุณวิ่งผ่านโดยไม่ได้อยู่เลนเดียวกับใคร จึงไม่มีโทษ ได้ครบ +36 (แต่เลนนอกใช้ Stamina มากขึ้น)" },
];
const BLOCK_RIVALS = [{ id: "a", gap: 15, style: "front", number: 2 }, { id: "b", gap: 30, style: "late", number: 3 }];

export function BlockedLab() {
  const myAvatar = useTrainingAvatar();
  const stepper = useStepper(BLOCKED_STEPS.length);
  const step = BLOCKED_STEPS[stepper.index];
  const players = useMemo(() => [
    { id: "you", name: "คุณ", current_lane: step.lane, running_style: "pace", display_number: 1, progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(step.you))), pack_state: "out", track_avatar: myAvatar || mobImage("pace") },
    ...BLOCK_RIVALS.map((rival) => ({ id: rival.id, name: "คู่แข่ง", current_lane: 3, running_style: rival.style, display_number: rival.number, progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(100 + rival.gap))), pack_state: "out", track_avatar: mobImage(rival.style) })),
  ], [step, myAvatar]);
  return <div className="training-lab tf-pack-lab tf-draft-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={players} currentUserId="you" label="จำลองเหตุการณ์ที่ทำให้เกิด Blocked" />
      </div>
    </div>
    <div className={`tf-pack-result ${step.blocked ? "is-in" : "is-out"}`} aria-live="polite">
      <strong>{stepper.index + 1}/{BLOCKED_STEPS.length} · {step.title}</strong>
      <span>{step.text}</span>
    </div>
    <StepperControls stepper={stepper} />
  </div>;
}

/* ---- Rush: a step-by-step replay of when Rush helps and when it does not ---- */
const RUSH_GAIN = 18;
const RUSH_STEPS = [
  { title: "สถานการณ์ 1: อยู่ Off Pack และมีกลุ่มอยู่ข้างหน้า", you: 100, lane: 3, stamina: 70, rivals: [{ score: 135, lane: 3, style: "front" }, { score: 140, lane: 4, style: "late" }],
    text: "คุณห่างกลุ่มข้างหน้า 35 Score เกินระยะ In Pack (20) จึงเป็น Off Pack" },
  { title: "ใช้ Rush: พุ่งเข้ากลุ่ม", you: 100 + RUSH_GAIN, lane: 3, stamina: 65, rush: true, rivals: [{ score: 135, lane: 3, style: "front" }, { score: 140, lane: 4, style: "late" }],
    text: `Rush เพิ่ม Score ทันที +${RUSH_GAIN} เท่าความเร็วปัจจุบัน เหลือห่างแค่ 17 Score คุณกลับเข้า In Pack โดยเสีย Stamina 5%` },
  { title: "สถานการณ์ 2: อยู่ In Pack อยู่แล้ว", you: 100, lane: 3, stamina: 70, rivals: [{ score: 90, lane: 3, style: "front" }, { score: 95, lane: 4, style: "late" }],
    text: "มีคู่แข่งตามหลังใกล้ ๆ ในระยะ In Pack คุณเป็น In Pack อยู่แล้ว" },
  { title: "ใช้ Rush: ทิ้งกลุ่มจนหลุด", you: 100 + RUSH_GAIN, lane: 3, stamina: 65, rush: true, bad: true, rivals: [{ score: 90, lane: 3, style: "front" }, { score: 95, lane: 4, style: "late" }],
    text: `Rush +${RUSH_GAIN} พาคุณนำห่างเกิน 20 Score คุณกลายเป็น Off Pack ทั้งที่ไม่จำเป็น ถ้าสายของคุณเด่นตอน In Pack จะเสียเปรียบ ไม่ควรใช้` },
  { title: "สถานการณ์ 3: Stamina ตึง", you: 100, lane: 3, stamina: 12, low: true, rivals: [{ score: 135, lane: 3, style: "front" }, { score: 140, lane: 4, style: "late" }],
    text: "Stamina เหลือน้อยมาก พอจ่าย Run เทิร์นถัดไปพอดี" },
  { title: "ใช้ Rush: เกิด Fatigue", you: 100 + RUSH_GAIN, lane: 3, stamina: 7, low: true, rush: true, bad: true, rivals: [{ score: 135, lane: 3, style: "front" }, { score: 140, lane: 4, style: "late" }],
    text: "Rush หัก Stamina 5% ทำให้เหลือไม่พอจ่าย Run ถัดไป เกิด Fatigue คะแนนรวมในเทิร์นหน้าลดลง 70% ไม่คุ้มกับ +18" },
];

export function RushLab() {
  const myAvatar = useTrainingAvatar();
  const range = rules.packRange;
  const tolerance = rules.packLaneTolerance;
  const stepper = useStepper(RUSH_STEPS.length);
  const step = RUSH_STEPS[stepper.index];
  const players = useMemo(() => {
    const all = [
      { id: "you", name: "คุณ", score: step.you, lane: step.lane, running_style: "pace", display_number: 1, track_avatar: myAvatar || mobImage("pace") },
      ...step.rivals.map((rival, index) => ({ id: `r${index}`, name: `R${index + 1}`, score: rival.score, lane: rival.lane, running_style: rival.style, display_number: index + 2, track_avatar: mobImage(rival.style) })),
    ];
    return all.map((runner) => ({
      ...runner,
      current_lane: runner.lane,
      progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(runner.score))),
      pack_state: all.some((other) => other.id !== runner.id && Math.abs(other.score - runner.score) <= range && Math.abs(other.lane - runner.lane) <= tolerance) ? "in" : "out",
    }));
  }, [step, myAvatar, range, tolerance]);
  const you = players[0];
  return <div className="training-lab tf-pack-lab tf-draft-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={players} currentUserId="you" label="จำลองการใช้ Rush ในสถานการณ์ต่าง ๆ" />
      </div>
      <div className="replay-field-key"><span><i data-pack="in" /> In Pack</span><span><i data-pack="out" /> Off Pack</span><span>ซ้าย → ขวา: Score น้อย → มาก</span></div>
    </div>
    <div className="tf-stamina" role="img" aria-label={`Stamina ${step.stamina}%`}>
      <span>Stamina</span>
      <i><b style={{ width: `${step.stamina}%` }} className={step.low ? "is-low" : ""} /></i>
      <em>{step.stamina}%</em>
    </div>
    <div className={`tf-pack-result ${step.bad ? "is-out" : step.rush ? "is-in" : "is-out"}`} aria-live="polite">
      <strong>{stepper.index + 1}/{RUSH_STEPS.length} · {step.title} · คุณเป็น {you.pack_state === "in" ? "In Pack" : "Off Pack"}{step.rush ? ` · Score +${RUSH_GAIN}` : ""}</strong>
      <span>{step.text}</span>
    </div>
    <StepperControls stepper={stepper} />
  </div>;
}

/* ---- Delay: a step-by-step replay of pulling a trailing rival back into your pack ---- */
const DELAY_STEPS = [
  { title: "สถานการณ์ 1: ผู้ตามอยู่เลยระยะ In Pack", you: 130, lane: 3, style: "pace", follower: { score: 100, lane: 4 },
    text: "มีผู้ตามอยู่เลนติดกัน ห่าง 30 Score เลยระยะ In Pack (20) ไปเล็กน้อย ตอนนี้คุณเป็น Off Pack" },
  { title: "ใช้ Delay: ถอยเข้าหาผู้ตาม", you: 120, lane: 3, style: "pace", follower: { score: 100, lane: 4 }, delay: 10,
    text: "คุณถอย Score ลง 10 พอให้ห่างเหลือ 20 ผู้ตามจึงกลับเข้า In Pack พร้อมคุณ ไม่ได้ผลักเขาไปข้างหน้า" },
  { title: "สถานการณ์ 2: ผู้ตามห่างเกินไป", you: 150, lane: 3, style: "pace", follower: { score: 100, lane: 3 }, bad: true,
    text: "ผู้ตามห่าง 50 Score เกินระยะ In Pack + 20 (รวม 40) ใช้ Delay ไม่ได้ เพราะต้องถอยมากเกินไป" },
  { title: "สถานการณ์ 3: ผู้ตามอยู่คนละเลน", you: 130, lane: 3, style: "pace", follower: { score: 100, lane: 6 }, bad: true,
    text: "ผู้ตามต้องอยู่เลนเดียวกันหรือเลนติดกัน ตอนนี้ห่างกัน 3 เลน ใช้ Delay ไม่ได้" },
  { title: "สถานการณ์ 4: สายที่เด่นตอน Off Pack", you: 130, lane: 3, style: "front", follower: { score: 100, lane: 4 },
    text: "คุณเป็นสาย Front ซึ่งตั้งแต่ Phase 2 ได้เต๋าดีกว่าตอน Off Pack ผู้ตามอยู่ห่าง 30 Score" },
  { title: "ใช้ Delay: ดึงเขามาแล้วเสียเปรียบ", you: 120, lane: 3, style: "front", follower: { score: 100, lane: 4 }, delay: 10, bad: true,
    text: "Delay ดึงผู้ตามเข้ามา คุณกลายเป็น In Pack ทำให้ได้เต๋าแย่ลง สายที่เด่นตอน Off Pack ไม่ควรใช้ Delay" },
];

export function DelayLab() {
  const myAvatar = useTrainingAvatar();
  const range = rules.packRange;
  const tolerance = rules.packLaneTolerance;
  const stepper = useStepper(DELAY_STEPS.length);
  const step = DELAY_STEPS[stepper.index];
  const players = useMemo(() => {
    const all = [
      { id: "you", name: "คุณ", score: step.you, lane: step.lane, running_style: step.style, display_number: 1, track_avatar: myAvatar || mobImage(step.style) },
      { id: "follower", name: "ผู้ตาม", score: step.follower.score, lane: step.follower.lane, running_style: "late", display_number: 2, track_avatar: mobImage("late") },
    ];
    return all.map((runner) => ({
      ...runner,
      current_lane: runner.lane,
      progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(runner.score))),
      pack_state: all.some((other) => other.id !== runner.id && Math.abs(other.score - runner.score) <= range && Math.abs(other.lane - runner.lane) <= tolerance) ? "in" : "out",
    }));
  }, [step, myAvatar, range, tolerance]);
  const you = players[0];
  return <div className="training-lab tf-pack-lab tf-draft-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={players} currentUserId="you" label="จำลองการใช้ Delay ในสถานการณ์ต่าง ๆ" />
      </div>
      <div className="replay-field-key"><span><i data-pack="in" /> In Pack</span><span><i data-pack="out" /> Off Pack</span><span>ซ้าย → ขวา: Score น้อย → มาก</span></div>
    </div>
    <div className={`tf-pack-result ${step.bad ? "is-out" : step.delay ? "is-in" : "is-out"}`} aria-live="polite">
      <strong>{stepper.index + 1}/{DELAY_STEPS.length} · {step.title} · คุณเป็น {you.pack_state === "in" ? "In Pack" : "Off Pack"}{step.delay ? ` · Score −${step.delay}` : ""}</strong>
      <span>{step.text}</span>
    </div>
    <StepperControls stepper={stepper} />
  </div>;
}

/* ---- Wit Reroll: threshold table by Wit and Style aptitude ---- */
const WIT_TABLE_ROWS = [1, 2, 3, 4, 5, 6, 8, 10];

export function WitRerollTable() {
  const [rank, setRank] = useState("G");
  const [wit, setWit] = useState(5);
  return <div className="training-lab tf-wit-table">
    <div className="tf-wit-table-scroll">
      <table>
        <caption>เกณฑ์ Wit Reroll ตาม Wit และความถนัด Style (ผลเต๋าพื้นฐานต้องต่ำกว่าตัวเลขในตาราง)</caption>
        <thead>
          <tr><th scope="col">Wit \ ความถนัด</th>{RANKS.map((item) => <th scope="col" key={item} className={item === rank ? "is-picked" : ""}><button type="button" onClick={() => setRank(item)} aria-pressed={item === rank}>{item}</button></th>)}</tr>
        </thead>
        <tbody>
          {WIT_TABLE_ROWS.map((row) => <tr key={row} className={row === wit ? "is-picked" : ""}>
            <th scope="row"><button type="button" onClick={() => setWit(row)} aria-pressed={row === wit}>Wit {row}</button></th>
            {RANKS.map((item) => {
              const picked = item === rank && row === wit;
              return <td key={item} className={picked ? "is-cell" : ""}>
                <button type="button" className="tf-wit-cell" aria-pressed={picked} aria-label={`Wit ${row} ความถนัด ${item} เกณฑ์ ${rerollThreshold(row, item)}`} onClick={() => { setWit(row); setRank(item); }}>{rerollThreshold(row, item)}</button>
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
    <p className="tf-wit-table-note" aria-live="polite">Wit {wit} · ความถนัด Style {rank} → เกณฑ์ <b>{rerollThreshold(wit, rank)}</b> ผลเต๋าพื้นฐานที่ต่ำกว่านี้จึงกด Wit Reroll ได้ · ค่า Wit สูงขึ้นหรือความถนัดสูงขึ้น เกณฑ์ก็สูงขึ้น กดได้ง่ายขึ้น</p>
  </div>;
}

/* ---- Skills overview: what a skill is and the kinds that exist in the real system, as stacked rows ---- */
const SKILL_SECTIONS = [
  { title: "องค์ประกอบของสกิล", color: "green", rows: [
    { name: "Cooldown", text: "รอกี่เทิร์นก่อนจะใช้สกิลเดิมซ้ำได้" },
    { name: "Mana", text: "ทรัพยากรที่ต้องจ่ายทุกครั้งที่ใช้ มาจากค่า Wit" },
    { name: "Target", text: "สกิลส่งผลกับใคร เช่น ตัวเอง หรือคู่แข่งที่อยู่ข้างหน้า / ข้างหลัง" },
    { name: "Trigger", text: "เงื่อนไขที่ต้องผ่านก่อนจึงใช้ได้ เช่น สายวิ่ง Phase ชนิดเส้นทาง หรือกลุ่มที่อยู่" },
    { name: "Effect", text: "ผลที่เกิดขึ้นเมื่อใช้สำเร็จ" },
  ] },
  { title: "สกิลที่ส่งผลกับตัวเอง", color: "blue", rows: [
    { icon: "acceleration", name: "Acceleration", text: "เพิ่มความเร็วปัจจุบันของสาวม้า ทำให้เต๋าทอยได้ค่าสูงขึ้น บางสกิลเพิ่มจำนวนเต๋าด้วย" },
    { icon: "velocity", name: "Velocity", text: "เพิ่มคะแนนที่ได้จากการทอย เพิ่มค่าต่ำสุดหรือแคปของเต๋า เป็นสกิลกลุ่มใหญ่ที่สุด" },
    { icon: "stamina", name: "Recovery", text: "ใช้เพื่อฟื้น Stamina ให้ตัวเอง" },
    { icon: "Concentration_rare", name: "Concentration", text: "ใช้ตอนออกตัว (เทิร์น 1) เพิ่มโบนัสความเร็วและคะแนนรวมของการทอย" },
    { icon: "lookup", name: "Look Up", text: "ขยายระยะ In Pack และเลนที่นับว่าอยู่ใกล้ เพื่อให้เข้าเป็น In Pack ได้ง่ายขึ้น" },
    { icon: "navigation", name: "Navigation", text: "ย้ายไปเลนที่จองไว้ได้ทันทีโดยไม่ต้องรอเทิร์นถัดไป" },
  ] },
  { title: "สกิลที่ส่งผลกับคู่แข่ง (Debuff)", color: "orange", rows: [
    { icon: "DecreaseVelocity_rare", name: "Decrease Velocity", text: "ลดความเร็วปัจจุบันของคู่แข่งที่อยู่ข้างหน้าหรือข้างหลัง" },
    { icon: "ReduceSTA_rare", name: "Reduce Stamina", text: "ลด Stamina ของคู่แข่ง บางสกิลบังคับให้คู่แข่งต้อง Rush" },
    { icon: "Blind_rare", name: "Blind", text: "ลดระยะ In Pack ของคู่แข่ง ทำให้เขาหลุดกลุ่มได้ง่ายขึ้น" },
  ] },
  { title: "สกิลทำงานเองและสกิลพิเศษ", color: "purple", rows: [
    { icon: "passive", name: "Passive", text: "ทำงานอัตโนมัติครั้งแรกที่ผ่านเงื่อนไขตอนเริ่มเทิร์น ส่วนใหญ่ปรับค่าสถานะระหว่างแข่ง แต่ยังต้องมี Mana" },
    { icon: "UniqueVelocity", name: "Unique", text: "สกิลยูนีคเฉพาะตัว รวมหลายผลไว้ด้วยกัน เช่น เพิ่มคะแนน ฟื้น Stamina และปรับค่าสถานะ มีทั้งแบบ Velocity, Acceleration และ Recovery" },
  ] },
];

export function SkillOverview() {
  return <div className="training-lab tf-skill-rows">
    {SKILL_SECTIONS.map((section) => <section key={section.title} className={`tf-skill-section is-${section.color}`}>
      <h4>{section.title}</h4>
      <ol>
        {section.rows.map((row) => <li key={row.name} className={row.icon ? "has-icon" : ""}>
          {row.icon && <span className="tf-skill-row-icon">{getSkillIcon(row.icon)}</span>}
          <strong>{row.name}</strong><span>{row.text}</span>
        </li>)}
      </ol>
    </section>)}
  </div>;
}

/* ---- Lesson 4: the six lanes drawn like the Race Replay page, each with its Stamina cost ---- */
export function LaneTrackLab() {
  const myAvatar = useTrainingAvatar();
  const [lane, setLane] = useState(3);
  const players = useMemo(() => [{
    id: "you", name: "คุณ", lane, current_lane: lane, running_style: "pace", display_number: 1,
    progress_ratio: 0.3, pack_state: "out", track_avatar: myAvatar || mobImage("pace"),
  }], [lane, myAvatar]);
  return <div className="training-lab tf-pack-lab tf-lane-track">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={players} currentUserId="you" label="เลนทั้ง 6 ของสนาม" />
        <div className="tf-lane-chips" role="radiogroup" aria-label="เลือกเลน">
          {LANES.map((number) => <button type="button" role="radio" aria-checked={number === lane} key={number}
            className={number === lane ? "is-selected" : ""} style={{ "--lane-y": `${packLaneY(number)}%` }} onClick={() => setLane(number)}>
            {number === 1 ? "เลนในสุด · " : number === 6 ? "เลยนอกสุด · " : ""}<b>{rules.laneCosts[number]} STA</b>
          </button>)}
        </div>
      </div>
      <div className="replay-field-key"><span>กดเลือกเลนเพื่อย้ายตัวละคร · ตัวเลขคือ Stamina ที่ต้องใช้ในเลนนั้นต่อเทิร์น</span></div>
    </div>
    <LaneCosts lane={lane} setLane={setLane} />
  </div>;
}

/* ---- Lesson 4: the four path types, one detailed row each ---- */
const PATH_DETAILS = {
  1: {
    dice: "ไม่ปรับค่าเต๋า ใช้ตารางเต๋าตามสายวิ่งและสถานะ In Pack / Off Pack ตรง ๆ",
    stamina: "ใช้ Stamina ตามต้นทุนของเลน (×1)",
    other: "ไม่มีโบนัสหรือโทษพิเศษ",
    tip: "เทิร์นที่ผลลัพธ์คาดเดาง่ายที่สุด เหมาะกับการใช้สกิลหรือ Zone ที่เพิ่มคะแนนรวมในเทิร์นตรง ๆ",
  },
  2: {
    dice: "ลดค่าสูงสุดของหน้าลูกเต๋าลง 5 แต่บวก Wit เพิ่มให้ทั้งค่าสูงสุดและค่าต่ำสุด (ทุก Wit 1 แต้ม +1)",
    stamina: "ใช้ Stamina ตามต้นทุนของเลน (×1)",
    other: "ยิ่ง Wit สูง ยิ่งชดเชยโทษ −5 ได้ และค่าต่ำสุดของเต๋าก็สูงขึ้นด้วย",
    tip: "ถ้า Wit น้อยกว่า 5 โค้งจะลดค่าเต๋าสูงสุด ถ้ามากกว่า 5 โค้งกลับให้ผลดี",
  },
  3: {
    dice: "ไม่ปรับหน้าลูกเต๋า แต่โบนัสคะแนนจาก Power คูณ 3",
    stamina: "ใช้ Stamina เป็น 2 เท่าของต้นทุนเลน (×2) หนักที่สุดในทุกเส้นทาง",
    other: "ความเร็วปัจจุบันลดลง 5% หนึ่งครั้งเมื่อเจอเนินขึ้นครั้งแรกของการแข่ง",
    tip: "Power สูงได้เปรียบมาก แต่ต้องมี Stamina พอจ่าย 2 เท่า และเตรียมสกิลหรือ Zone ให้พร้อมก่อนถึงเทิร์นนี้",
  },
  4: {
    dice: "เพิ่มค่าสูงสุดและค่าต่ำสุดของหน้าลูกเต๋าตาม Wit × 1.5 (ปัดลง)",
    stamina: "ไม่เสีย Stamina จากเลนเลย (×0)",
    other: "เป็นเทิร์นพักเก็บแรง Stamina ที่เหลือไปใช้ต่อในเทิร์นถัดไป",
    tip: "Wit สูงได้เต๋าดีขึ้นมากในเทิร์นนี้ และเป็นโอกาสเปลี่ยนไปเลนนอกโดยไม่เสียพลังเพิ่ม",
  },
};

export function PathCostLab() {
  return <div className="training-lab tf-path-rows">
    {Object.values(PATH_INFO).map((path) => {
      const detail = PATH_DETAILS[path.id];
      return <div className={`tf-path-row is-path-${path.id}`} key={path.id}>
        <div className="tf-path-row-head">
          <span className="training-path-icon"><img src={RACE_PATH_ICONS[path.id]} alt="" /></span>
          <h4>{path.label} <small>{path.name}</small></h4>
          <strong>Stamina ที่ต้องใช้ในเลน ×{path.multiplier}</strong>
        </div>
        <dl className="tf-path-row-body">
          <div><dt>ลูกเต๋า</dt><dd>{detail.dice}</dd></div>
          <div><dt>Stamina</dt><dd>{detail.stamina}</dd></div>
          <div><dt>ผลอื่น ๆ</dt><dd>{detail.other}</dd></div>
          <div className="is-tip"><dt>ข้อควรจำ</dt><dd>{detail.tip}</dd></div>
        </dl>
      </div>;
    })}
  </div>;
}

/* ---- Lesson 4: Mana from Wit and style aptitude ---- */
const MANA_DISTANCES = [["sprint", 8], ["mile", 8], ["medium", 12], ["long", 16]];
const MANA_EXAMPLE_SKILL = PRACTICE_SKILLS.find((skill) => skill.id === "rec_010");

/* Spend the example skill every time it is ready and affordable, to show Mana as a budget over a whole race. */
function simulateMana({ wit, rank, turns, skill }) {
  const gain = roundLikePython((10 + wit * 2) * rules.aptitudeModifier[rank]);
  let mana = startingMana(wit);
  let cooldown = 0;
  return Array.from({ length: turns }, (_, index) => {
    const before = mana;
    const used = cooldown === 0 && mana >= skill.cost;
    if (used) { mana -= skill.cost; cooldown = skill.cooldown; }
    const row = { turn: index + 1, before, used };
    mana += gain;
    cooldown = Math.max(0, cooldown - 1);
    return row;
  });
}

export function ManaLab({ maxStat }) {
  const [wit, setWit] = useState(Math.min(5, maxStat));
  const [rank, setRank] = useState("C");
  const [manaDistance, setManaDistance] = useState("medium");
  const witMeta = statMeta.find((item) => item.key === "wit");
  const skill = MANA_EXAMPLE_SKILL;
  const turnCount = MANA_DISTANCES.find(([key]) => key === manaDistance)[1];
  const plan = simulateMana({ wit, rank, turns: turnCount, skill });
  const peak = Math.max(...plan.map((row) => row.before), 1);
  const uses = plan.filter((row) => row.used).length;

  return <div className="training-lab tf-mana-lab">
    <section className="tf-mana-step">
      <h4><span>1</span> ปรับ Wit และความถนัด Style</h4>
      <div className="training-controls">
        <label><span className="tf-mana-label"><img src={witMeta.icon} alt="" /> Wit <b>{wit}</b></span>
          <input type="range" className="stat-slider" min={1} max={maxStat} step={1} value={wit} aria-label={`Wit ${wit}`}
            style={{ "--pct": `${maxStat > 1 ? ((wit - 1) / (maxStat - 1)) * 100 : 0}%`, "--stat-color": witMeta.color }} onChange={(event) => setWit(Number(event.target.value))} />
        </label>
        <div><span>ความถนัด Style (มีผลกับค่าฟื้น)</span><RankPills label="ระดับความถนัด Style" value={rank} onChange={setRank} /></div>
      </div>
    </section>

    <section className="tf-mana-step">
      <h4><span>2</span> ได้ Mana เท่าไร</h4>
      <div className="tf-mana-figures" aria-live="polite">
        <div className="is-key"><small>Mana เริ่มต้น</small><strong>{startingMana(wit)}</strong><em>100 + 10 × Wit</em></div>
        <div><small>ฟื้นทุกเทิร์น</small><strong>+{manaRegen(wit, rank)}</strong><em>(10 + 2 × Wit) × Style</em></div>
      </div>
    </section>

    <section className="tf-mana-step">
      <h4><span>3</span> สกิลหนึ่งครั้งจ่ายเท่าไร</h4>
      <div className="tf-mana-example">
        <RealSkillCard skill={skill} triggerText={triggerText(skill.trigger)} effects={effectText(skill)} />
        <p>สกิลจริง <b>{skill.name}</b> จ่าย Mana <b>{skill.cost}</b> ต่อครั้ง Wit {wit} มี Mana เริ่มต้น {startingMana(wit)} พอจ่ายได้ <b className="is-key">{Math.floor(startingMana(wit) / skill.cost)} ครั้ง</b> แต่สกิลเดิมต้องรอ Cooldown {skill.cooldown} เทิร์นก่อนใช้ซ้ำ Mana ที่เหลือจึงเอาไปใช้กับสกิลอื่นได้ ถ้า Mana ไม่พอจะใช้ไม่ได้ แม้เข้าเงื่อนไขครบ</p>
      </div>
    </section>

    <section className="tf-mana-step">
      <h4><span>4</span> Cooldown Skill</h4>
      <div className="training-lane-pills tf-mana-distance" role="group" aria-label="เลือกประเภทสนาม">
        {MANA_DISTANCES.map(([key, turns]) => <button type="button" key={key} aria-pressed={key === manaDistance} className={key === manaDistance ? "is-selected" : ""} onClick={() => setManaDistance(key)}>{DISTANCE_LABELS[key]} · {turns} เทิร์น</button>)}
      </div>
      <div className="tf-mana-chart" role="img" aria-label={`Mana ต้นแต่ละเทิร์น และเทิร์นที่ใช้ ${skill.name}`}>
        {plan.map((row) => <div key={row.turn} className={row.used ? "is-used" : ""}>
          <em>{row.before}</em>
          <i style={{ height: `${Math.max(6, (row.before / peak) * 100)}%` }} />
          <small>{row.turn}</small>
          <b>{row.used ? "ใช้" : ""}</b>
        </div>)}
      </div>
      <p className="tf-mana-chart-note">ถ้ากด <b>{skill.name}</b> ทุกครั้งที่พร้อม (Cooldown {skill.cooldown} เทิร์น และสมมติว่าเข้าเงื่อนไขทุกเทิร์น) จะใช้ได้ <b className="is-key">{uses} ครั้ง</b> ตลอดสนามนี้ แท่งคือ Mana ที่มีตอนเริ่มเทิร์น แท่งสีส้มคือเทิร์นที่กดสกิล</p>
    </section>
  </div>;
}

/* ---- Lesson 4: Zone builder ---- */
export function ZoneLab() {
  const [levels, setLevels] = useState({});
  const used = Object.values(levels).reduce((sum, value) => sum + value, 0);
  const left = rules.zonePoints - used;
  const change = (key, delta) => setLevels((previous) => {
    const current = previous[key] || 0;
    const next = current + delta;
    if (next < 0 || next > rules.zoneMaxPerField || (delta > 0 && left <= 0)) return previous;
    return { ...previous, [key]: next };
  });
  return <div className="training-lab">
    <div className="training-lab-head">
      <div className="training-points" aria-live="polite"><span>แต้ม Zone คงเหลือ</span><strong>{left}</strong><em>/ {rules.zonePoints}</em></div>
      <button type="button" className="training-ghost-btn" onClick={() => setLevels({})}>ล้าง Zone</button>
    </div>
    <div className="training-zone-list">
      {ZONE_FIELDS.map((field) => {
        const level = levels[field.key] || 0;
        const perLevel = rules.zoneValue[field.key];
        return <div className={`training-zone-row${level ? " is-active" : ""}`} key={field.key}>
          <div><strong>{field.label}</strong><small>{field.sign}{perLevel}{field.unit} ต่อระดับ · {field.when}</small></div>
          <div className="training-zone-stepper">
            <button type="button" aria-label={`ลด ${field.label}`} disabled={level === 0} onClick={() => change(field.key, -1)}>−</button>
            <b aria-live="polite">{level}</b>
            <button type="button" aria-label={`เพิ่ม ${field.label}`} disabled={left <= 0 || level >= rules.zoneMaxPerField} onClick={() => change(field.key, 1)}>+</button>
          </div>
          <span className="training-zone-total">{level ? `${field.sign}${zoneEffect(field.key, level)}${field.unit}` : "—"}</span>
        </div>;
      })}
    </div>
    <p className="training-muted-line">แต่ละทางใส่ได้ไม่เกิน {rules.zoneMaxPerField} ระดับ · ใช้ Zone ได้ 1 ครั้งต่อการแข่ง</p>
  </div>;
}

/* ---- Lesson 5: pre-race planning board ---- */
export function PrepBoard({ maxStat }) {
  const [raceId, setRaceId] = useState("TennoShoSpring");
  const [styleId, setStyleId] = useState("Late");
  const race = getRace(raceId);
  const style = RUNNING_STYLES.find((item) => item.id === styleId);
  const counts = race.path.reduce((acc, pathId) => ({ ...acc, [pathId]: (acc[pathId] || 0) + 1 }), {});
  const uphillTurns = race.path.map((pathId, index) => (pathId === 3 ? index + 1 : null)).filter(Boolean);
  // Stamina cost with the 100 base per turn (lane 2): turn 1 is always 100, then 100 x the path multiplier.
  const total = race.path.reduce((sum, pathId, index) => sum + (index === 0 ? ROUTE_BASE_COST : ROUTE_BASE_COST * PATH_INFO[pathId].multiplier), 0);
  const staminaNeeded = Math.max(1, Math.ceil((total - 800) / 100));
  return <div className="training-lab">
    <RacePicker raceId={raceId} onChange={setRaceId} />
    <div className="training-style-picker" role="group" aria-label="เลือกสายวิ่ง">
      {RUNNING_STYLES.map((item) => <button type="button" key={item.id} className={item.id === styleId ? "is-selected" : ""} style={{ "--style-color": item.color }} aria-pressed={item.id === styleId} onClick={() => setStyleId(item.id)}><strong>{item.id}</strong><span>{item.thai}</span></button>)}
    </div>
    <ol className="training-plan">
      <li><b>จัดความถนัด</b><span>สนามนี้ใช้ {TRACK_LABELS[race.track]} · {DISTANCE_LABELS[race.distanceType]} · {style.id} เท่านั้น ถ้าถนัดตัวไหนต่ำ ลองเปลี่ยนสายวิ่งหรือเลือกสนามอื่น</span></li>
      <li><b>อ่านเส้นทาง</b><span>{race.turns} เทิร์น Phase ละ {race.turns / 4} เทิร์น · {Object.entries(counts).map(([id, count]) => `${PATH_INFO[id].label} ${count}`).join(" · ")}</span></li>
      <li><b>จุดต้องระวัง</b><span>{uphillTurns.length ? `เนินขึ้นที่เทิร์น ${uphillTurns.join(", ")} Stamina ที่ใช้เป็น 2 เท่า และโบนัส Power ×3 เตรียมสกิลหรือ Zone ให้พร้อมก่อนถึงช่วงนี้` : "สนามนี้ไม่มีเนินขึ้น"}</span></li>
      <li><b>เตรียม Stamina</b><span>คิดต้นทุนฐาน {ROUTE_BASE_COST} ต่อเทิร์น (เลน 2) ทั้งสนามใช้ Stamina {formatNumber(total)} (ยังไม่รวม Draft แดด Guts) {staminaNeeded > maxStat ? `ต้องมีค่า Stamina มากกว่า ${maxStat} จึงพอจ่ายครบ` : `ต้องมีค่า Stamina อย่างน้อย ${staminaNeeded} จึงพอจ่ายครบ`}</span></li>
      <li><b>เลือกกลยุทธ์</b><span>{style.strategy}</span></li>
    </ol>
  </div>;
}

/* ---- Lesson 4: In Pack / Off Pack on the same lane map the Race Replay page uses ---- */
const PACK_SCORE_MIN = 40;
const PACK_SCORE_MAX = 240;
const mobImage = (style) => `${import.meta.env.BASE_URL}mobs/rookie_${style}.webp`;
// Left to right (back to front): End, Late, Pace (you), Front. Each runner shows the mob portrait of its style.
const PACK_RIVALS = [
  { id: "end", name: "End", score: 85, lane: 5, running_style: "end", display_number: 1, track_avatar: mobImage("end") },
  { id: "late", name: "Late", score: 105, lane: 2, running_style: "late", display_number: 2, track_avatar: mobImage("late") },
  { id: "front", name: "Front", score: 170, lane: 4, running_style: "front", display_number: 4, track_avatar: mobImage("front") },
];
const packProgress = (score) => Math.min(1, Math.max(0, (score - PACK_SCORE_MIN) / (PACK_SCORE_MAX - PACK_SCORE_MIN)));
const packLaneY = (lane) => 12 + (lane - 1) * 15;

export function PackLab() {
  const myAvatar = useTrainingAvatar();
  const range = rules.packRange;
  const tolerance = rules.packLaneTolerance;
  const [score, setScore] = useState(125);
  const [lane, setLane] = useState(3);

  const runners = useMemo(() => {
    const all = [{ id: "you", name: "คุณ", score, lane, running_style: "pace", display_number: 3, track_avatar: myAvatar || mobImage("pace") }, ...PACK_RIVALS];
    return all.map((runner) => ({
      ...runner,
      current_lane: runner.lane,
      progress_ratio: Math.min(0.96, Math.max(0.04, packProgress(runner.score))),
      pack_state: all.some((other) => other.id !== runner.id
        && Math.abs(other.score - runner.score) <= range && Math.abs(other.lane - runner.lane) <= tolerance) ? "in" : "out",
    }));
  }, [score, lane, range, tolerance, myAvatar]);

  const you = runners[0];
  const checks = PACK_RIVALS.map((rival) => {
    const gap = Math.abs(rival.score - score);
    const laneGap = Math.abs(rival.lane - lane);
    return { rival, gap, laneGap, scoreOk: gap <= range, laneOk: laneGap <= tolerance };
  });
  const hit = checks.find((check) => check.scoreOk && check.laneOk);
  const nearest = [...checks].sort((left, right) => (
    Math.max(0, left.gap - range) / range + Math.max(0, left.laneGap - tolerance)
    - (Math.max(0, right.gap - range) / range + Math.max(0, right.laneGap - tolerance))
  ))[0];
  const detail = (check) => `${check.rival.name}: Score ห่าง ${check.gap} ${check.scoreOk ? "✓" : `✗ (เกิน ${range})`} · เลนต่าง ${check.laneGap} ${check.laneOk ? "✓" : `✗ (เกิน ${tolerance})`}`;

  const zoneTop = packLaneY(Math.max(1, lane - tolerance)) - 7.5;
  const zoneBottom = packLaneY(Math.min(6, lane + tolerance)) + 7.5;
  const zoneStyle = {
    "--zone-left": packProgress(score - range),
    "--zone-right": packProgress(score + range),
    "--zone-top": `${zoneTop}%`,
    "--zone-height": `${zoneBottom - zoneTop}%`,
  };

  return <div className="training-lab tf-pack-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <div className="tf-pack-zone" style={zoneStyle} aria-hidden="true"><span>กรอบ In Pack ของคุณ</span></div>
        <RacePositionTrack players={runners} currentUserId="you" label="ตำแหน่งนักวิ่งตัวอย่าง" />
      </div>
      <div className="replay-field-key"><span><i data-pack="in" /> In Pack</span><span><i data-pack="out" /> Off Pack</span><span>ซ้าย → ขวา: End · Late · Pace (คุณ) · Front</span></div>
    </div>
    <div className="training-controls">
      <label>Score ของคุณ <b>{score}</b>
        <input type="range" min={60} max={220} step={5} value={score} onChange={(event) => setScore(Number(event.target.value))} />
      </label>
      <div role="radiogroup" aria-label="เลือกเลนของคุณ">เลนของคุณ
        <div className="training-lane-map">
          {LANES.map((number) => <button type="button" role="radio" aria-checked={number === lane} className={number === lane ? "is-selected" : ""} key={number} onClick={() => setLane(number)}><b>{number}</b></button>)}
        </div>
      </div>
    </div>
    <div className={`tf-pack-result is-${you.pack_state}`} aria-live="polite">
      <strong>{you.pack_state === "in" ? "คุณเป็น In Pack" : "คุณเป็น Off Pack"}</strong>
      <span>{hit ? `${detail(hit)} เข้าเงื่อนไขทั้งสองข้อ` : `ยังไม่มีคู่แข่งเข้าเงื่อนไขทั้งสองข้อ ใกล้สุดคือ ${detail(nearest)}`}</span>
    </div>
    <p className="training-muted-line">เงื่อนไข: Score ห่างไม่เกิน {range} และเลนต่างไม่เกิน {tolerance} กับคู่แข่งอย่างน้อย 1 คน</p>
  </div>;
}

/* ---- Lesson 4: dice notation and per-style dice tables (White = Off Pack, Gold = In Pack) ---- */
const diceLabel = (rule) => (rule.kh === undefined ? `${rule.d}d` : `${rule.d}d kh${rule.kh}`);
const PHASES = [1, 2, 3, 4];

function DicePips({ rule, values }) {
  const kept = rule.kh ?? rule.d;
  return <span className="tf-pips" aria-hidden="true">
    {Array.from({ length: rule.d }, (_, index) => <i key={index} className={index < kept ? "is-kept" : ""}>{values ? values[index].value : ""}</i>)}
  </span>;
}

function DiceStyleCard({ styleId }) {
  const style = RUNNING_STYLES.find((item) => item.id === styleId);
  const table = rules.dicePreset[styleId];
  return <div className="tf-dice-card" style={{ "--tf-style": style.color }}>
    <h4><b>{style.name}</b><span>{style.thai}</span></h4>
    <div className="tf-dice-table" role="table" aria-label={`ตารางเต๋า ${style.name}`}>
      <div role="row" className="tf-dice-row is-head"><span role="columnheader" />{PHASES.map((phase) => <span role="columnheader" key={phase}>Phase {phase}</span>)}</div>
      {[["Gold", "In Pack"], ["White", "Off Pack"]].map(([key, label]) => <div role="row" className={`tf-dice-row is-${key === "Gold" ? "in" : "out"}`} key={key}>
        <span role="rowheader" className="tf-dice-label"><i data-pack={key === "Gold" ? "in" : "out"} />{label}</span>
        {PHASES.map((phase) => {
          const rule = table[key][phase];
          return <span role="cell" key={phase}><b>{diceLabel(rule)}</b><DicePips rule={rule} /></span>;
        })}
      </div>)}
    </div>
  </div>;
}

export function DiceFrontPace() {
  return <div className="training-lab tf-dice-cards"><DiceStyleCard styleId="Front" /><DiceStyleCard styleId="Pace" /></div>;
}

export function DiceLateEnd() {
  return <div className="training-lab tf-dice-cards"><DiceStyleCard styleId="Late" /><DiceStyleCard styleId="End" /></div>;
}

/* Same layout as the bot's /dice_table embed: one table per pack state, a row per style. */
const diceCompact = (rule) => (rule.kh === undefined ? `${rule.d}d` : `${rule.d}dkh${rule.kh}`);
const DICE_STYLES = ["Front", "Pace", "Late", "End"];

export function DiceTableLab() {
  // The selected cell (style + pack state + phase) decides which dice rule the roll test uses.
  const [pick, setPick] = useState({ style: "Pace", pack: "Gold", phase: 2 });
  const [rolled, setRolled] = useState(null);
  const blocks = [["White", "Off Pack Roll", "out"], ["Gold", "In Pack Roll", "in"]];
  const rule = rules.dicePreset[pick.style][pick.pack][pick.phase];
  const kept = rule.kh ?? rule.d;
  const choose = (style, pack, phase) => { setPick({ style, pack, phase }); setRolled(null); };
  const roll = () => {
    const values = Array.from({ length: rule.d }, () => Math.floor(Math.random() * 20) + 1).sort((a, b) => b - a);
    setRolled(values.map((value, index) => ({ value, kept: index < kept })));
  };
  const sum = rolled ? rolled.filter((die) => die.kept).reduce((total, die) => total + die.value, 0) : null;
  const packLabel = pick.pack === "Gold" ? "In Pack" : "Off Pack";
  return <div className="training-lab tf-dtable">
    <div className="tf-dtable-embed">
      <h4>Dice Table</h4>
      <p>ตารางการทอยเต๋าตาม Style และ Phase · แตะช่องเพื่อเลือกกติกาที่จะทดสอบทอย</p>
      {blocks.map(([key, title, pack]) => <section key={key} className="tf-dtable-block">
        <h5><i data-pack={pack} />{title}</h5>
        <div className="tf-dtable-grid" role="table" aria-label={title}>
          <div role="row" className="tf-dtable-row is-head"><span role="columnheader">Style</span>{PHASES.map((phase) => <span role="columnheader" key={phase}>P{phase}</span>)}</div>
          {DICE_STYLES.map((styleId) => <div role="row" key={styleId} className={`tf-dtable-row${pick.style === styleId && pick.pack === key ? " is-picked-row" : ""}`}>
            <span role="rowheader">{styleId}</span>
            {PHASES.map((phase) => {
              const active = pick.style === styleId && pick.pack === key && pick.phase === phase;
              return <button type="button" role="cell" key={phase} className={`tf-dtable-cell${active ? " is-selected" : ""}`} aria-pressed={active} aria-label={`${styleId} ${title} Phase ${phase}`} onClick={() => choose(styleId, key, phase)}>{diceCompact(rules.dicePreset[styleId][key][phase])}</button>;
            })}
          </div>)}
        </div>
      </section>)}
    </div>
    <div className={`tf-dtable-test is-${pick.pack === "Gold" ? "in" : "out"}`}>
      <div className="tf-dtable-pick">
        <span><i data-pack={pick.pack === "Gold" ? "in" : "out"} />{pick.style} · {packLabel} · Phase {pick.phase}</span>
        <strong>{diceCompact(rule)}</strong>
        <small>{rule.kh === undefined ? `ทอย ${rule.d} ลูก รวมทุกลูก` : `ทอย ${rule.d} ลูก เก็บ ${rule.kh} ลูกที่สูงสุดมารวมกัน`}</small>
      </div>
      <div className="tf-dice-tray" aria-live="polite">
        {rolled
          ? rolled.map((die, index) => <span key={index} className={`tf-die${die.kept ? " is-kept" : ""}`}>{die.value}</span>)
          : Array.from({ length: rule.d }, (_, index) => <span key={index} className="tf-die is-blank">?</span>)}
      </div>
      <div className="tf-dice-actions">
        <button type="button" className="training-primary-btn" onClick={roll}>ทดสอบทอย</button>
        <p className="tf-dice-sum">{sum === null ? "กดทดสอบทอยเพื่อดูผล" : `ผลรวมของลูกที่เก็บ = ${sum}`}</p>
      </div>
      <p className="training-muted-line">ตัวอย่างนี้สุ่มค่า 1–20 เพื่อดูวิธีเก็บลูก ไม่ใช่เพดานจริงของแต่ละสายและ Phase</p>
    </div>
  </div>;
}

/* A frozen turn-summary situation for decision quizzes: lane map (same as Race Replay), style, Phase, Stamina and action status.
   When `action` is set ("rush" | "delay" | "none") the "you" marker moves to show what that choice would do. */
export function ScenarioView({ scenario, action = null }) {
  const myAvatar = useTrainingAvatar();
  const range = rules.packRange;
  const tolerance = rules.packLaneTolerance;
  const gain = scenario.rushGain ?? 15;
  const baseScore = scenario.you.score;

  const trailing = scenario.rivals
    .filter((rival) => rival.score < baseScore && Math.abs(rival.lane - scenario.you.lane) <= tolerance
      && baseScore - rival.score > range && baseScore - rival.score <= range + 20)
    .sort((left, right) => right.score - left.score)[0];

  let youScore = baseScore;
  let note = null;
  let staminaDrop = 0;
  if (action === "rush") {
    if (scenario.rushUsed) note = "ใช้ Rush ไม่ได้ เพราะใช้ไปแล้ว";
    else { youScore += gain; staminaDrop = 5; note = `Rush: Score +${gain}`; }
  } else if (action === "delay") {
    if (!trailing) note = "ใช้ Delay ไม่ได้ ไม่มีผู้ตามที่เข้าเงื่อนไข (เลยระยะ In Pack ไม่เกิน +20 และเลนติดกัน)";
    else { const back = baseScore - trailing.score - range; youScore -= back; note = `Delay: ถอย ${back} Score เพื่อดึงผู้ตามเข้า In Pack`; }
  } else if (action === "none") note = "ไม่ทำอะไร ตำแหน่งเท่าเดิม";

  const packOf = (list, id) => {
    const target = list.find((runner) => runner.id === id);
    return list.some((other) => other.id !== id && Math.abs(other.score - target.score) <= range && Math.abs(other.lane - target.lane) <= tolerance) ? "in" : "out";
  };
  const build = (youAt) => [
    { id: "you", name: "คุณ", score: youAt, lane: scenario.you.lane, running_style: scenario.style.toLowerCase(), display_number: 1, track_avatar: myAvatar || mobImage(scenario.style.toLowerCase()) },
    ...scenario.rivals.map((rival, index) => ({ id: `r${index}`, name: `R${index + 1}`, score: rival.score, lane: rival.lane, running_style: rival.style, display_number: index + 2, track_avatar: mobImage(rival.style) })),
  ];
  const before = build(baseScore);
  const after = build(youScore);
  const beforePack = packOf(before, "you");
  const afterPack = packOf(after, "you");

  // Fixed axis (independent of the chosen action) so markers glide instead of rescaling.
  const scores = [...scenario.rivals.map((rival) => rival.score), baseScore - 40, baseScore + gain];
  const min = Math.min(...scores) - 25;
  const max = Math.max(...scores) + 25;
  const runners = after.map((runner) => ({
    ...runner,
    current_lane: runner.lane,
    progress_ratio: Math.min(0.94, Math.max(0.06, (runner.score - min) / (max - min))),
    pack_state: packOf(after, runner.id),
  }));
  const packLabel = (value) => (value === "in" ? "In Pack" : "Off Pack");
  const staminaPercent = scenario.staminaPercent - staminaDrop;

  return <div className="tf-scenario tf-pack-lab">
    <div className="race-replay-page">
      <div className="race-replay-stage">
        <div className="replay-lane-bands" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }} />)}</div>
        <div className="replay-lane-labels" aria-hidden="true">{LANES.map((number) => <span key={number} style={{ "--lane-y": `${packLaneY(number)}%` }}><small>เลน</small>{number}</span>)}</div>
        <RacePositionTrack players={runners} currentUserId="you" label="สถานการณ์ตอนสรุปเทิร์น" />
      </div>
      <div className="replay-field-key"><span><i data-pack="in" /> In Pack</span><span><i data-pack="out" /> Off Pack</span><span>วงที่มีป้าย “คุณ” คือตัวคุณ · ซ้ายคือ Score น้อย ขวาคือ Score มาก</span></div>
    </div>
    <div className="tf-stamina" role="img" aria-label={`Stamina ${scenario.staminaLabel}`}>
      <span>Stamina</span>
      <i><b style={{ width: `${staminaPercent}%` }} className={scenario.staminaTight && action === "rush" ? "is-low" : scenario.staminaPercent <= 25 ? "is-low" : ""} /></i>
      <em>{scenario.staminaLabel}</em>
    </div>
    {action && <p className={`tf-scenario-result is-${afterPack}`} aria-live="polite">
      <strong>{note}</strong>
      <span>{beforePack === afterPack ? `สถานะยังเป็น ${packLabel(afterPack)}` : `สถานะเปลี่ยน ${packLabel(beforePack)} → ${packLabel(afterPack)}`}{action === "rush" && scenario.staminaTight && !scenario.rushUsed ? " · Stamina เหลือไม่พอจ่าย Run ถัดไป เกิด Fatigue" : ""}</span>
    </p>}
  </div>;
}

/* ---- Lesson 7: try both rerolls (same buttons and rules as the Discord run result) ---- */
const REROLL_BONUS = 25;
const REROLL_THRESHOLD = 28;
const REROLL_START = 2;
const rollFour = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 20) + 1)
  .sort((left, right) => right - left).map((value, index) => ({ value, kept: index < 2 }));
const keptSum = (dice) => dice.filter((die) => die.kept).reduce((total, die) => total + die.value, 0);

export function RerollLab() {
  const [turn, setTurn] = useState(null);
  const [normalLeft, setNormalLeft] = useState(REROLL_START);
  const [witLeft, setWitLeft] = useState(REROLL_START);
  const [log, setLog] = useState([]);

  const run = () => {
    const dice = rollFour();
    const base = keptSum(dice);
    setTurn({ dice, base, topUp: 0, total: base + REROLL_BONUS });
    setLog([`Run: คะแนนรวม ${base + REROLL_BONUS}`]);
  };
  const reroll = (kind) => {
    const dice = rollFour();
    const base = keptSum(dice);
    let total = base + REROLL_BONUS;
    let topUp = 0;
    if (kind === "wit" && total <= turn.total) { topUp = turn.total + 1 - total; total += topUp; }
    const label = kind === "wit" ? "Wit Reroll" : "สุ่มใหม่";
    setLog((current) => [...current, `${label}: ${turn.total} → ${total}${total < turn.total ? " (ต่ำลง)" : ""}${topUp ? ` (ระบบเติมให้ +${topUp})` : ""}`]);
    setTurn({ dice, base, topUp, total, previous: turn.total });
    if (kind === "wit") setWitLeft((value) => value - 1); else setNormalLeft((value) => value - 1);
  };
  const reset = () => { setTurn(null); setNormalLeft(REROLL_START); setWitLeft(REROLL_START); setLog([]); };

  const witReady = Boolean(turn) && witLeft > 0 && turn.base < REROLL_THRESHOLD;
  const delta = turn && turn.previous !== undefined ? turn.total - turn.previous : null;
  let witHint = "กด Run เพื่อทอยครั้งแรกก่อน";
  if (turn) {
    if (witLeft <= 0) witHint = "Wit Reroll หมดแล้ว";
    else witHint = turn.base < REROLL_THRESHOLD ? `ผลเต๋าพื้นฐาน ${turn.base} ต่ำกว่าเกณฑ์ ${REROLL_THRESHOLD} จึงกดได้` : `ผลเต๋าพื้นฐาน ${turn.base} ไม่ต่ำกว่าเกณฑ์ ${REROLL_THRESHOLD} จึงกดไม่ได้`;
  }

  return <div className="training-lab tf-reroll">
    <div className="tf-reroll-card">
      <div className="tf-dice-tray" aria-live="polite">
        {turn
          ? turn.dice.map((die, index) => <span key={`${turn.total}-${index}`} className={`tf-die${die.kept ? " is-kept" : ""}`}>{die.value}</span>)
          : Array.from({ length: 4 }, (_, index) => <span key={index} className="tf-die is-blank">?</span>)}
      </div>
      <dl className="tf-reroll-sum">
        <div><dt>ผลเต๋าพื้นฐาน (4d kh2)</dt><dd>{turn ? turn.base : "–"}</dd></div>
        <div><dt>โบนัสจากค่าสถานะ</dt><dd>+{REROLL_BONUS}</dd></div>
        {turn && turn.topUp > 0 && <div className="is-guarantee"><dt>Wit Reroll รับประกันเพิ่ม</dt><dd>+{turn.topUp}</dd></div>}
        <div className="is-total"><dt>คะแนนรวมในเทิร์น</dt><dd>{turn ? turn.total : "–"}{delta !== null && <em className={delta >= 0 ? "is-up" : "is-down"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}</em>}</dd></div>
      </dl>
    </div>
    <div className="tf-reroll-actions">
      <button type="button" className="training-primary-btn" onClick={run} disabled={Boolean(turn)}>Run</button>
      <div className="tf-reroll-pair">
        <button type="button" className="tf-reroll-btn is-normal" disabled={!turn || normalLeft <= 0} onClick={() => reroll("normal")}>🎲 สุ่มใหม่ <small>เหลือ {normalLeft}</small></button>
        <button type="button" className="tf-reroll-btn is-wit" disabled={!witReady} onClick={() => reroll("wit")}>Wit Reroll <small>เหลือ {witLeft}</small></button>
      </div>
      <button type="button" className="training-text-btn" onClick={reset}><RotateCcw size={14} aria-hidden="true" /> เริ่มใหม่</button>
    </div>
    <p className="tf-reroll-hint" aria-live="polite">{witHint}</p>
    {log.length > 0 && <ol className="tf-reroll-log">{log.map((entry, index) => <li key={index}>{entry}</li>)}</ol>}
    <p className="training-muted-line">ตัวอย่างนี้ตั้งเกณฑ์ Wit Reroll ไว้ที่ {REROLL_THRESHOLD} และสุ่มเต๋า 1–20 เพื่อให้ลองง่าย ค่าจริงขึ้นกับ Wit ความถนัดสายวิ่ง และกติกาเต๋าของคุณ</p>
  </div>;
}
