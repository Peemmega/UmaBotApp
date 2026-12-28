import { useEffect, useRef, useState } from "react";
import Reveal from "../ui/Reveal";
import { Pagination } from "../ui";
import RaceCard from "./RaceCard";
import { c } from "./shared";

const CAROUSEL_LIMIT = 10;
const PAGE_SIZE = 10;
const OFFICIAL = <span className={c("badge official-tag")}>นับเฉพาะรายการทางการ (Official)</span>;

export function WinsCarousel({ wins, status, memberOf, onOpenHistory, onOpenRace }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const venues = new Set(wins.map((w) => w.stage_key)).size;
  const update = () => {
    const node = track.current;
    if (node) setEdges({ start: node.scrollLeft <= 2, end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 2 });
  };
  const scroll = (direction) => track.current?.scrollBy({ left: direction * (track.current.clientWidth + 12), behavior: "smooth" });

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [wins]);

  return (
    <Reveal as="section" className={c("sheet-card")} id="team-wins">
      <div className={c("title-banner")}>
        <h2>สนามที่ทีมชนะมาแล้ว</h2>
        <span className={c("badge")}>{wins.length} ชัยชนะ · {venues} สนาม</span>
        <span className={c("spacer")} />
        {OFFICIAL}
        {wins.length ? <button type="button" onClick={onOpenHistory}>ดูประวัติเต็ม</button> : null}
      </div>
      <div className={c("sheet-body")}>
        {!wins.length ? <p className={c("muted")}>{status === "loading" ? "กำลังโหลด..." : status === "error" ? "โหลดประวัติการแข่งไม่สำเร็จ" : "ยังไม่มีชัยชนะในรายการทางการ"}</p> : (
          <div className={c("carousel")}>
            <button type="button" className={c("carousel-btn prev")} onClick={() => scroll(-1)} disabled={edges.start} aria-label="ก่อนหน้า">‹</button>
            <div className={c("carousel-track")} ref={track} onScroll={update} tabIndex={0} aria-label="รายการที่ทีมชนะ">
              {wins.slice(0, CAROUSEL_LIMIT).map((race) => <RaceCard key={race.race_id} race={race} member={memberOf(race.uma_id)} onOpen={onOpenRace} />)}
            </div>
            <button type="button" className={c("carousel-btn next")} onClick={() => scroll(1)} disabled={edges.end} aria-label="ถัดไป">›</button>
          </div>
        )}
      </div>
    </Reveal>
  );
}

export function WinsHistory({ wins, memberOf, page, onPage, onBack, onOpenRace }) {
  const pageCount = Math.max(1, Math.ceil(wins.length / PAGE_SIZE));
  const current = Math.min(Math.max(page, 1), pageCount);
  const shown = wins.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section className={c("sheet-card history")}>
      <div className={c("title-banner")}>
        <button type="button" onClick={onBack}>← กลับหน้าทีม</button>
        <h2>ประวัติชัยชนะทั้งหมด</h2>
        <span className={c("spacer")} />
        {OFFICIAL}
      </div>
      <div className={c("sheet-body")}>
        <p className={c("muted")}>{wins.length} รายการ · เรียงจากใหม่ไปเก่า</p>
        <div className={c("history-grid")}>
          {shown.map((race) => <RaceCard key={race.race_id} race={race} member={memberOf(race.uma_id)} onOpen={onOpenRace} />)}
        </div>
        <Pagination page={current} pageCount={pageCount} onPageChange={onPage} label="ประวัติชัยชนะ" />
      </div>
    </section>
  );
}
