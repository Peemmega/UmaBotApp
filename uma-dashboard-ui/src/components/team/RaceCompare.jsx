import { useState } from "react";
import { mainStats } from "../../data/dashboardConfig";
import { c, fmt, MAX_RANK, raceCourse, raceDate, signed, typeLabel } from "./shared";

// four lines on one plot: score gained (left axis, solid) and position (right axis, dashed, 1 on top)
const SERIES = [["sa", "คะแนน A"], ["sb", "คะแนน B"], ["ra", "ลำดับ A"], ["rb", "ลำดับ B"]];
const STEPS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 150, 200];

function TurnChart({ a, b }) {
  const [focus, setFocus] = useState("sa");
  const W = 720, H = 440, L = 44, R = 36, TOP = 28, BASE = 404;
  const n = Math.max(1, a.gains.length, b.gains.length);
  const slot = (W - L - R) / n;
  const x = (i) => L + slot * (i + 0.5);
  const max = Math.max(1, ...a.gains, ...b.gains);
  const step = STEPS.find((v) => v * (MAX_RANK - 1) >= max) || Math.ceil(max / (MAX_RANK - 1));
  const yScore = (v) => BASE - (v / (step * (MAX_RANK - 1))) * (BASE - TOP);
  const yRank = (p) => TOP + ((p - 1) / (MAX_RANK - 1)) * (BASE - TOP);
  const data = { sa: [a.gains, yScore], sb: [b.gains, yScore], ra: [a.positions, yRank], rb: [b.positions, yRank] };
  // the focused line is painted last so it sits on top
  const order = [...SERIES.map(([key]) => key).filter((key) => key !== focus), ...(focus === "all" ? [] : [focus])];
  const describe = (run, i) => (run.gains[i] === undefined ? "-" : `+${run.gains[i]} (#${run.positions[i] ?? "-"})`);

  return (
    <div className={c("turnchart")} data-focus={focus}>
      <div className={c("seg")}>
        {[...SERIES, ["all", "ทั้งหมด"]].map(([key, label]) => (
          <button type="button" key={key} className={focus === key ? c("on") : ""} aria-pressed={focus === key} onClick={() => setFocus(key)}>
            {key === "all" ? null : <i className={c("swatch", key[1], key[0] === "r" && "rank")} />}{label}
          </button>
        ))}
      </div>
      <div className={c("gain-scroll")}>
        <svg className={c("chart")} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="คะแนนและลำดับในแต่ละเทิร์น">
          <g className={c("axis-score")}>
            {Array.from({ length: MAX_RANK }, (_, i) => i * step).map((v) => (
              <g key={v}><line className={c("grid")} x1={L} x2={W - R} y1={yScore(v)} y2={yScore(v)} /><text x={L - 8} y={yScore(v) + 3} textAnchor="end">{v}</text></g>
            ))}
            <text x={L - 8} y={10} textAnchor="end">คะแนน</text>
          </g>
          <g className={c("axis-rank")}>
            {Array.from({ length: MAX_RANK }, (_, i) => i + 1).map((p) => <text key={p} x={W - R + 8} y={yRank(p) + 3}>#{p}</text>)}
            <text x={W} y={10} textAnchor="end">ลำดับ</text>
          </g>
          {order.map((key) => {
            const [values, y] = data[key];
            const rank = key[0] === "r";
            return (
              <g key={key} className={c("series", key, key[1], rank ? "rank" : "score")}>
                <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
                {values.map((v, i) => (
                  <g key={i}>
                    <circle cx={x(i)} cy={y(v)} r={4} />
                    <text x={x(i)} y={y(v) + (key[1] === "b" ? 17 : -9)} textAnchor="middle">{rank ? `#${v}` : `+${v}`}</text>
                  </g>
                ))}
              </g>
            );
          })}
          {Array.from({ length: n }, (_, i) => (
            <g key={i}>
              <title>{`เทิร์น ${i + 1}\nA: ${describe(a, i)}\nB: ${describe(b, i)}`}</title>
              <rect x={x(i) - slot / 2} y={0} width={slot} height={BASE} fill="transparent" />
              <text x={x(i)} y={H - 8} textAnchor="middle">{i + 1}</text>
            </g>
          ))}
          <text x={L - 8} y={H - 8} textAnchor="end">เทิร์น</text>
        </svg>
      </div>
    </div>
  );
}

const better = (va, vb, lower) => (va === vb ? ["", ""] : (lower ? va < vb : va > vb) ? [c("better"), ""] : ["", c("better")]);

const hasStat = (run, key) => run.baseStats[key] !== null && run.baseStats[key] !== undefined;
const skillList = (list, showCount) => (list.length
  ? <ul className={c("cmp-skills")} style={{ margin: 0, paddingLeft: 16 }}>{list.map((s) => <li key={s.id}>{s.name}{showCount && s.count > 1 ? ` ×${s.count}` : ""}</li>)}</ul>
  : "-");

function Row({ label, a, b, marks = ["", ""] }) {
  return <tr><th>{label}</th><td className={marks[0]}>{a}</td><td className={marks[1]}>{b}</td></tr>;
}

/* `a` and `b` are runs built by raceRun(). */
export default function RaceCompare({ a, b }) {
  const pct = (run) => (run.staminaStart ? Math.round((run.staminaEnd / run.staminaStart) * 100) : null);
  const stamina = (run) => (pct(run) === null ? "-" : `${fmt(run.staminaEnd)} / ${fmt(run.staminaStart)} (${pct(run)}%)`);
  const sameLength = a.total_turns === b.total_turns;
  const diffs = a.gains.slice(0, b.gains.length).map((v, i) => v - b.gains[i]);
  const label = (run) => `${run.stage_name} · ${raceDate(run)}`;

  return (
    <div className={c("cmp-grid")}>
      <div style={{ overflowX: "auto" }}>
        <table className={c("cmp")}>
          <thead><tr><th /><th className={c("a")}>A</th><th className={c("b")}>B</th></tr></thead>
          <tbody>
            <Row label="รายการ" a={a.stage_name} b={b.stage_name} />
            <Row label="สนาม" a={raceCourse(a)} b={raceCourse(b)} />
            <Row label="วันที่" a={raceDate(a)} b={raceDate(b)} />
            <Row label="ประเภท" a={typeLabel(a)} b={typeLabel(b)} />
            <Row label="จำนวนเทิร์น" a={a.total_turns} b={b.total_turns} />
            <Row label="อันดับ" a={`#${a.final_rank}`} b={`#${b.final_rank}`} marks={better(a.final_rank, b.final_rank, true)} />
            <Row label="คะแนน" a={fmt(a.final_score)} b={fmt(b.final_score)} marks={sameLength ? better(a.final_score, b.final_score) : undefined} />
            <Row label="Stamina เหลือ" a={stamina(a)} b={stamina(b)} marks={pct(a) === null || pct(b) === null ? undefined : better(pct(a), pct(b))} />
            <Row label="สกิลที่ใช้" a={a.skillsUsed} b={b.skillsUsed} />
            {mainStats.map((stat) => <Row key={stat.key} label={stat.label}
              a={hasStat(a, stat.key) ? fmt(a.baseStats[stat.key]) : "-"} b={hasStat(b, stat.key) ? fmt(b.baseStats[stat.key]) : "-"}
              marks={hasStat(a, stat.key) && hasStat(b, stat.key) ? better(Number(a.baseStats[stat.key]), Number(b.baseStats[stat.key])) : undefined} />)}
            <Row label="สกิลที่ติดตั้ง" a={skillList(a.equippedSkills)} b={skillList(b.equippedSkills)} />
            <Row label="สกิลที่ใช้จริง" a={skillList(a.usedSkills, true)} b={skillList(b.usedSkills, true)} />
            <Row label="Zone ใช้ตอนเทิร์น" a={a.zoneTurn ?? "-"} b={b.zoneTurn ?? "-"} />
          </tbody>
        </table>
        <div className={c("cmp-note")}>
          A ได้มากกว่า {diffs.filter((d) => d > 0).length} เทิร์น · B ได้มากกว่า {diffs.filter((d) => d < 0).length} เทิร์น (จาก {diffs.length}) · ผลต่างรวม A−B {signed(diffs.reduce((s, d) => s + d, 0))}
          {sameLength ? "" : " · จำนวนเทิร์นต่างกัน เทียบเฉพาะเทิร์นที่มีทั้งคู่"}
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div className={c("legend")}>
          <span><i style={{ background: "var(--cmp-a)" }} />A · {label(a)}</span>
          <span><i style={{ background: "var(--cmp-b)" }} />B · {label(b)}</span>
        </div>
        <TurnChart a={a} b={b} />
        <small className={c("muted")}>เส้นทึบ = คะแนนที่ได้ในเทิร์น (แกนซ้าย) · เส้นประ = ลำดับ (แกนขวา)</small>
      </div>
    </div>
  );
}
