import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import RaceHistoryDetailModal from "../RaceHistoryDetailModal";
import { readAllHistory, readHistory } from "../../api/teamApi";
import RaceCompare from "./RaceCompare";
import raceRun from "./raceRun";
import { c, fmt, MAX_RANK, raceDate, typeLabel } from "./shared";

const LATEST = 10;
const FILTERS = [["all", "ทั้งหมด"], ["official", "ทางการ"], ["practice", "ซ้อม"]];

function TrendChart({ races }) {
  const list = races.slice(0, 14).reverse(); // oldest first
  const W = 560, H = 320, L = 30, R = 14, TOP = 12, BOTTOM = 26;
  const y = (p) => TOP + ((p - 1) / (MAX_RANK - 1)) * (H - TOP - BOTTOM);
  const x = (i) => (list.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (list.length - 1));
  return (
    <svg className={c("chart")} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="แนวโน้มอันดับ">
      {Array.from({ length: MAX_RANK }, (_, i) => i + 1).map((p) => (
        <g key={p}><line className={c("grid")} x1={L} x2={W - R} y1={y(p)} y2={y(p)} /><text x={L - 8} y={y(p) + 3} textAnchor="end">{p}</text></g>
      ))}
      <polyline points={list.map((r, i) => `${x(i)},${y(r.final_rank)}`).join(" ")} fill="none" stroke="var(--uma-primary)" strokeWidth={2} strokeLinejoin="round" />
      {list.map((r, i) => (
        <g key={r.race_id}>
          <circle cx={x(i)} cy={y(r.final_rank)} r={5} fill={r.record_type === "official" ? "var(--uma-primary)" : "#fff"} stroke="var(--uma-primary)" strokeWidth={2}>
            <title>{`${raceDate(r)} · ${r.stage_name} · อันดับ ${r.final_rank} (${typeLabel(r)})`}</title>
          </circle>
          <text x={x(i)} y={H - 8} textAnchor="middle">{raceDate(r).slice(5)}</text>
        </g>
      ))}
    </svg>
  );
}

function Distribution({ races }) {
  const rows = [
    ["1st", (p) => p === 1, "var(--uma-gold)"],
    ["2nd", (p) => p === 2, "#b9c1c9"],
    ["3rd", (p) => p === 3, "#d9a577"],
    ["4th+", (p) => p >= 4, "color-mix(in srgb, var(--uma-primary) 40%, #fff)"],
  ];
  return rows.map(([label, match, color]) => {
    const count = races.filter((r) => match(r.final_rank)).length;
    return (
      <div className={c("dist-row")} key={label}>
        <span>{label}</span>
        <div className={c("bar")}><span style={{ width: `${(count / (races.length || 1)) * 100}%`, background: color }} /></div>
        <b>{count}</b>
      </div>
    );
  });
}

/* Summary, history and two-race comparison for one team member. */
export default function MemberRaceStats({ userId }) {
  const [history, setHistory] = useState({ status: "loading", races: [] });
  const [filter, setFilter] = useState("all");
  const [picks, setPicks] = useState(null); // null = not chosen yet: compare the two latest
  const [details, setDetails] = useState({});
  const [openRace, setOpenRace] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    readAllHistory(`/player/${encodeURIComponent(userId)}/race-history`, controller.signal)
      .then((races) => setHistory({ status: "ready", races: races.filter((r) => r.final_rank) }))
      .catch((error) => { if (error.name !== "AbortError") setHistory({ status: "error", races: [] }); });
    return () => controller.abort();
  }, [userId]);

  const races = useMemo(() => history.races.filter((r) => filter === "all" || r.record_type === filter), [history.races, filter]);
  const latest = races.slice(0, LATEST);
  const chosen = (picks ?? latest.slice(0, 2).map((r) => r.race_id)).filter((id) => latest.some((r) => r.race_id === id));
  const chosenKey = chosen.join("|");

  useEffect(() => {
    const controller = new AbortController();
    chosenKey.split("|").filter(Boolean).forEach((raceId) => {
      readHistory(`/race-history/${encodeURIComponent(raceId)}`, controller.signal)
        .then((detail) => setDetails((current) => ({ ...current, [raceId]: detail })))
        .catch((error) => { if (error.name !== "AbortError") setDetails((current) => ({ ...current, [raceId]: null })); });
    });
    return () => controller.abort();
  }, [chosenKey]);

  if (history.status !== "ready") {
    return <section className={c("dsec")}><h3>สถิติการแข่ง</h3><div className={c("empty")}>{history.status === "error" ? "โหลดประวัติการแข่งไม่สำเร็จ" : "กำลังโหลด..."}</div></section>;
  }

  const toggle = (raceId, checked) => setPicks(checked ? [...chosen, raceId].slice(-2) : chosen.filter((id) => id !== raceId));
  const ranks = races.map((r) => r.final_rank);
  const kpis = races.length ? [
    ["แข่งทั้งหมด", races.length],
    ["ชนะ", ranks.filter((p) => p === 1).length],
    ["ติดโพเดียม", `${Math.round((ranks.filter((p) => p <= 3).length / races.length) * 100)}%`],
    ["อันดับเฉลี่ย", (ranks.reduce((a, p) => a + p, 0) / races.length).toFixed(1)],
    ["อันดับดีที่สุด", `#${Math.min(...ranks)}`],
    ["รายการทางการ", races.filter((r) => r.record_type === "official").length],
  ] : [];
  const [pa, pb] = chosen.map((id) => details[id]);

  return (
    <>
      <section className={c("dsec")}>
        <div className={c("row")}>
          <h3>สถิติการแข่ง</h3>
          <span className={c("spacer")} />
          <div className={c("seg")}>
            {FILTERS.map(([key, label]) => (
              <button type="button" key={key} className={filter === key ? c("on") : ""} onClick={() => { setFilter(key); setPicks(null); }}>{label}</button>
            ))}
          </div>
        </div>
        {races.length ? (
          <>
            <div className={c("kpis")}>{kpis.map(([label, value]) => <div className={c("kpi")} key={label}><span>{label}</span><b>{value}</b></div>)}</div>
            <div className={c("dgrid")} style={{ marginTop: 14 }}>
              <div><b>แนวโน้มอันดับ <small className={c("muted")}>(● ทางการ ○ ซ้อม)</small></b><TrendChart races={races} /></div>
              <div><b>การกระจายผลการแข่ง</b><Distribution races={races} /></div>
            </div>
          </>
        ) : <div className={c("empty")}>ไม่มีรายการแข่งในตัวกรองนี้</div>}
      </section>

      <section className={c("dsec")}>
        <h3>ประวัติการแข่ง <small>{latest.length} รายการล่าสุด · ติ๊กเลือก 2 รายการเพื่อเปรียบเทียบ</small></h3>
        <div className={c("race-list")}>
          {latest.length
            ? <div className={c("rrow head")}><span /><span>ชื่อ</span><span>วันที่</span><span className={c("rank")}>ลำดับ</span><span className={c("score")}>คะแนน</span><span /></div>
            : <div className={c("empty")}>ยังไม่มีประวัติการแข่งขัน</div>}
          {latest.map((race) => (
            <label key={race.race_id} className={c("rrow", chosen.includes(race.race_id) && "picked")}>
              <input type="checkbox" checked={chosen.includes(race.race_id)} onChange={(event) => toggle(race.race_id, event.target.checked)} aria-label="เลือกเพื่อเปรียบเทียบ" />
              <span className={c("nm")}><b>{race.stage_name}</b></span>
              <span className={c("date")}>{raceDate(race)}</span>
              <span className={c("place rank", race.final_rank <= 3 && `p${race.final_rank}`)}>{race.final_rank}</span>
              <span className={c("score")}>{fmt(race.final_score)}</span>
              <button type="button" className={c("rrow-open")} onClick={(event) => { event.preventDefault(); event.stopPropagation(); setOpenRace(race); }}>รายละเอียด</button>
            </label>
          ))}
        </div>
      </section>

      <section className={c("dsec")}>
        <h3>เปรียบเทียบการแข่ง 2 รายการ</h3>
        {chosen.length < 2 ? <div className={c("empty")}>เลือกรายการแข่ง 2 รายการจากประวัติด้านบน</div>
          : pa && pb ? <RaceCompare a={raceRun(pa, userId)} b={raceRun(pb, userId)} />
            : <div className={c("empty")}>{pa === null || pb === null ? "โหลดรายละเอียดการแข่งไม่สำเร็จ" : "กำลังโหลด..."}</div>}
      </section>
      {openRace && createPortal(<RaceHistoryDetailModal raceId={openRace.race_id} fallback={openRace} onClose={() => setOpenRace(null)} />, document.body)}
    </>
  );
}
