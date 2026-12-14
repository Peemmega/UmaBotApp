import { useEffect, useState } from "react";
import useCountUp from "../../hooks/useCountUp";
import { FANS_ICON } from "../../api/teamApi";
import { rankIcon, teamRank } from "../../data/teamRank";
import { c, fmt, raceTitle } from "./shared";

const PETALS = Array.from({ length: 16 }, (_, i) => ({ left: `${(i * 61 + 13) % 100}%`, animationDuration: `${6 + (i % 5)}s`, animationDelay: `-${(i * 1.3) % 9}s` }));
const SPARKS = [[4, 14], [88, 24], [74, 90], [10, 78]].map(([x, y], i) => ({ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.6}s` }));

export default function TeamHero({ name, memberCount, totalFans, wins, onOpenRank, onRename, onOpenWins }) {
  const rank = teamRank(totalFans);
  const members = useCountUp(memberCount, 1400);
  const fans = useCountUp(totalFans, 1400);
  const [filled, setFilled] = useState(false);
  const latest = wins.slice(0, 8);

  useEffect(() => {
    const timer = window.setTimeout(() => setFilled(true), 350);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <section className={c("hero")}>
        <div className={c("hero-art")} aria-hidden="true" />
        <div className={c("hero-petals")} aria-hidden="true">{PETALS.map((style, i) => <i key={i} style={style} />)}</div>
        <div className={c("hero-info")}>
          <button type="button" className={c("rank-emblem")} onClick={onOpenRank} aria-label={`Team Rank ${rank.label} ดูเกณฑ์ทั้งหมด`} title="ดูเกณฑ์ Rank ทั้งหมด">
            <img src={rankIcon(rank.index)} alt="" />
            {SPARKS.map((style, i) => <i key={i} className={c("fx-spark")} style={style} />)}
          </button>
          <div className={c("hero-main")}>
            <div className={c("hero-head")}>
              <div className={c("hero-title")}><h1>{name}</h1></div>
              {onRename ? <button type="button" onClick={onRename}>แก้ไขชื่อทีม</button> : null}
            </div>
            <div className={c("resources")}>
              <div className={c("resource-pill")}><span className={c("label")}>สมาชิก</span><b>{members}</b></div>
              <div className={c("resource-pill")}><span className={c("label")}><img src={FANS_ICON} alt="" />แฟนคลับทีม</span><b>{fmt(fans)}</b></div>
            </div>
            <div className={c("rank-strip")}>
              <b>Team Rank {rank.label}</b>
              <div className={c("bar")}><span style={{ width: filled ? `${Math.round(rank.progress * 100)}%` : "0%" }} /></div>
              <small className={c("muted")}>{rank.next ? `อีก ${fmt(rank.remaining)} fans ถึง ${rank.next}` : "Rank สูงสุดแล้ว"}</small>
            </div>
          </div>
        </div>
      </section>

      {latest.length ? (
        <div className={c("ticker")}>
          <span className={c("ticker-tag")}>🏆 ชัยชนะล่าสุด</span>
          <div className={c("ticker-window")}>
            <div className={c("ticker-track")}>
              {[0, 1].map((copy) => latest.map((race) => (
                <button type="button" key={`${copy}-${race.race_id}`} onClick={onOpenWins} tabIndex={copy ? -1 : 0} aria-hidden={copy ? "true" : undefined}>
                  {raceTitle(race)}<b>{race.uma_name}</b>
                </button>
              )))}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
