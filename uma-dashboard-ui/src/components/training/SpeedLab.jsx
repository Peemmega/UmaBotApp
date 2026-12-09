/** @jsxImportSource @stat-icons */
import { useState } from "react";
import rules from "../../data/systemGuideRules.json";
import { statMeta } from "../../data/statMeta";
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { RUNNING_STYLES } from "../../data/systemGuide";
import { PATH_INFO } from "../../data/trainingCourse";
import * as E from "../../utils/practiceRace";

/* Lesson lab: current speed and acceleration across the 8 turns of the practice track.
   Uses E.speedProfile, which matches the practice engine turn by turn (start speed, acceleration at each turn start,
   cap by Phase, x0.95 on uphill), so what the learner sees here is what the dice use. */

const MAX_STAT = rules.maxCoreStats.main;
const CHART_MAX = 34;

export function SpeedLab() {
  const [style, setStyle] = useState("Pace");
  const [speedStat, setSpeedStat] = useState(4);
  const [power, setPower] = useState(3);

  const profile = E.speedProfile({ rules, style, stats: { speed: speedStat, power } });
  const morePower = E.speedProfile({ rules, style, stats: { speed: speedStat, power: Math.min(MAX_STAT, power + 1) } });
  const start = rules.maxSpeedPhase[style].start + 0.5 * speedStat;
  const last = profile[profile.length - 1];
  const gainPerPower = morePower[morePower.length - 1].speed - last.speed;
  const phaseAccel = [1, 2, 3, 4].map((phase) => profile.find((row) => row.phase === phase && row.turn > 1)?.accel ?? profile.find((row) => row.phase === phase).accel);
  const stat = (key) => statMeta.find((entry) => entry.key === key);

  return <div className="training-lab tf-speed">
    <div className="tf-pr-styles" role="radiogroup" aria-label="เลือกสายวิ่ง">
      {RUNNING_STYLES.map((item) => <button type="button" role="radio" aria-checked={style === item.id} key={item.id} className={style === item.id ? "is-selected" : ""} style={{ "--tf-style": item.color }} onClick={() => setStyle(item.id)}>
        <b>{item.name}</b><small>{item.thai}</small>
      </button>)}
    </div>

    <div className="tf-speed-sliders">
      {[["speed", "Speed", speedStat, setSpeedStat, "ยกความเร็วเริ่มต้นและเพดาน"], ["power", "Power", power, setPower, "ทำให้เร่งเร็วขึ้นทุกเทิร์น"]].map(([key, label, value, setValue, note]) => <label key={key} style={{ "--tf-stat": stat(key).color }}>
        <span><img src={stat(key).icon} alt="" /><b data-stat-plain="">{label}</b><em>{value}</em></span>
        <input type="range" className="stat-slider" min={1} max={MAX_STAT} step={1} value={value} aria-label={`${label} ${value}`}
          style={{ "--pct": `${((value - 1) / (MAX_STAT - 1)) * 100}%`, "--stat-color": stat(key).color }} onChange={(event) => setValue(Number(event.target.value))} />
        <small>{note}</small>
      </label>)}
    </div>

    <div className="tf-speed-chart" role="img" aria-label="ความเร็วปัจจุบันของแต่ละเทิร์น">
      {profile.map((row) => <div className="tf-speed-col" key={row.turn}>
        <small className="tf-speed-phase">P{row.phase}</small>
        <div className="tf-speed-bar-wrap">
          <i className="tf-speed-cap" style={{ bottom: `${(row.cap / CHART_MAX) * 100}%` }} title={`เพดาน ${row.cap}`} />
          <b className={`tf-speed-bar${row.capped ? " is-capped" : ""}`} style={{ height: `${(row.speed / CHART_MAX) * 100}%` }} />
        </div>
        <strong>{row.speed.toFixed(1)}</strong>
        <img src={RACE_PATH_ICONS[row.pathType]} alt={PATH_INFO[row.pathType].label} />
        <em>เต๋า {row.diceMin}–{row.diceMax}</em>
        <small>เทิร์น {row.turn}</small>
      </div>)}
    </div>
    <p className="training-muted-line tf-speed-key"><i className="tf-speed-cap-key" /> เส้นขีด = เพดานความเร็วของ Phase นั้น · แท่งสีส้ม = ชนเพดานแล้ว · ตัวเลขใต้แท่ง = ความเร็วที่เต๋าใช้ในเทิร์นนั้น (หลังคิดเนินขึ้น −5%)</p>

    <ul className="tf-speed-facts">
      <li>ความเร็วเริ่มต้น <b>{start.toFixed(1)}</b> = ค่าของสาย {rules.maxSpeedPhase[style].start} + 0.5 × Speed {speedStat}</li>
      <li>ค่าเร่งต่อเทิร์น Phase 1–4: <b>+{phaseAccel.map((value) => value.toFixed(2)).join(" · +")}</b> (สาย {style} · Power {power})</li>
      <li>ถึงเทิร์น 8 ได้ความเร็ว <b>{last.speed.toFixed(1)}</b> จากเพดาน {last.cap} · เพิ่ม Power อีก 1 จะได้ {gainPerPower >= 0 ? "+" : ""}{gainPerPower.toFixed(1)} ความเร็วตอนท้าย</li>
    </ul>
  </div>;
}
