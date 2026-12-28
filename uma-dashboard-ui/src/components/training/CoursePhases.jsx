/** @jsxImportSource @stat-icons */
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { PATH_INFO, formatNumber, phaseOf } from "../../data/trainingCourse";

/* Course information laid out like the race detail page on the website: stat tiles, then one row per Phase with a cell per turn. */
const PATH_COLOR = { 1: "straight", 2: "curve", 3: "uphill", 4: "downhill" };
const PHASE_NAMES = ["Start", "Mid", "Late", "Last Spurt"];

export function CourseStats({ name, track, distance, distanceM, turns }) {
  return <div className="tf-course-stats" aria-label="ข้อมูลสนาม">
    <div><span>สนามแข่ง</span><strong>{name}</strong></div>
    <div><span>Track</span><strong>{track}</strong></div>
    <div><span>Distance</span><strong>{distance} · {formatNumber(distanceM)} m</strong></div>
    <div><span>จำนวนเทิร์น</span><strong>{turns}</strong></div>
  </div>;
}

export default function CoursePhases({ path, label = "เส้นทางการแข่งขัน", current = null }) {
  const phases = PHASE_NAMES.map((name, index) => ({
    name, phase: index + 1,
    turns: path.map((pathId, turnIndex) => ({ pathId, turn: turnIndex + 1 })).filter((item) => phaseOf(item.turn, path.length) === index + 1),
  }));
  return <div className="tf-course-phases" role="group" aria-label={label}>
    {phases.map(({ phase, name, turns }) => <div className={`tf-course-phase phase-${phase}`} key={phase}>
      <div className="tf-course-phase-label"><span>PHASE {phase}</span>{" "}<strong>{name}</strong></div>
      <div className="tf-course-turns" role="list" aria-label={`Phase ${phase} ${name}`} style={{ "--turn-count": turns.length }}>
        {turns.map(({ pathId, turn }) => <div className={`tf-course-turn is-${PATH_COLOR[pathId]}${current === turn ? " is-current" : ""}`} role="listitem" aria-current={current === turn ? "step" : undefined} key={turn}>
          <span><span className="tf-sr-only">เทิร์น </span>{turn}</span>
          <img src={RACE_PATH_ICONS[pathId]} alt="" />
          <strong>{PATH_INFO[pathId].label}</strong>
        </div>)}
      </div>
    </div>)}
  </div>;
}
