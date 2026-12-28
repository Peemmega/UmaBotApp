import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { Trophy } from "lucide-react";
import Reveal from "./ui/Reveal";
import { BOT_API_BASE } from "../api/playerApi";
import { toAbsoluteBotUrl, DEFAULT_AVATAR_URL } from "../utils/avatar";
import { getRaceImage } from "../utils/raceSchedule";
import "../styles/hallOfFame.css";

const HISTORY_LIMIT = 100; // the API's maximum per request
const SHOWN = 9; // three on the podium plus one full row

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : new Intl.DateTimeFormat("th-TH", { year: "numeric", month: "short", day: "numeric" }).format(date);
};

/* One entry per Uma that won an official race: most fans first, then the latest win.
   `races` is newest first. */
function rankWinners(races, fans) {
  const winners = new Map();
  races.forEach((race) => {
    const id = String(race.winner_id || "");
    if (!id || id.startsWith("mob_")) return;
    if (!winners.has(id)) winners.set(id, { id, name: race.winner_name || id, trainer: race.winner_trainer_name, fans: Number(fans[id] || 0), wins: 0, latest: race });
    winners.get(id).wins += 1;
  });
  return [...winners.values()].sort((a, b) => b.fans - a.fans || String(b.latest.finished_at).localeCompare(String(a.latest.finished_at)));
}

async function getJson(path, signal) {
  const response = await fetch(`${BOT_API_BASE}${path}`, { signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

export default function HallOfFameSection({ onOpenProfile }) {
  const ref = useRef(null);
  const near = useInView(ref, { once: true, margin: "400px 0px" }); // load only when scrolled close
  const [state, setState] = useState({ status: "loading", winners: [], images: {}, total: 0 });

  useEffect(() => {
    if (!near) return undefined;
    const controller = new AbortController();
    Promise.all([
      // official races are public, so no viewer identity is needed
      getJson(`/race-history?record_type=official&limit=${HISTORY_LIMIT}`, controller.signal),
      // portraits are optional: the list still renders without them
      getJson("/api/players/summary", controller.signal).catch(() => ({ players: [] })),
    ])
      .then(([history, summary]) => {
        const images = Object.fromEntries((summary.players || []).map((player) => [String(player.id), player.image_url]));
        const fans = Object.fromEntries((summary.players || []).map((player) => [String(player.id), player.fans]));
        setState({ status: "ready", winners: rankWinners(history.races || [], fans), images, total: history.total || 0 });
      })
      .catch((error) => {
        if (error.name !== "AbortError") setState({ status: "error", winners: [], images: {}, total: 0 });
      });
    return () => controller.abort();
  }, [near]);

  const { status, winners, images, total } = state;
  const message = status === "loading" ? "กำลังโหลด..."
    : status === "error" ? "โหลดข้อมูลไม่สำเร็จ"
      : winners.length ? "" : "ยังไม่มีผู้ชนะรายการทางการ";

  return (
    <section className="hall-of-fame" id="hall-of-fame" aria-labelledby="hall-of-fame-title" ref={ref}>
      <Reveal as="header" className="hall-heading">
        <h2 id="hall-of-fame-title"><span className="home-title-gem" aria-hidden="true">✦</span> HALL OF FAME <span className="home-title-gem" aria-hidden="true">✦</span></h2>
        <p>หอเกียรติยศ</p>
        <small>สาวม้าที่ชนะรายการทางการ เรียงตาม Fan point{total > HISTORY_LIMIT ? ` (นับจาก ${HISTORY_LIMIT} รายการล่าสุด)` : ""}</small>
      </Reveal>

      {message ? <p className="hall-message" role="status"><Trophy size={22} />{message}</p> : (
        <ol className="hall-grid">
          {winners.slice(0, SHOWN).map((winner, index) => (
            <Reveal as="li" key={winner.id} delay={(index % 4) * 0.04} className={`hall-card${index < 3 ? ` is-top is-place-${index + 1}` : ""}`}>
              <button
                type="button"
                className="hall-open"
                aria-label={`เปิดโปรไฟล์ ${winner.name}`}
                onClick={() => onOpenProfile({ id: winner.id, userId: winner.id, name: winner.name, image_url: images[winner.id] || "", type: "Umamusume" })}
              />
              <span className="hall-place">{index + 1}</span>
              <div className="hall-portrait">
                <img
                  src={toAbsoluteBotUrl(images[winner.id]) || DEFAULT_AVATAR_URL}
                  alt=""
                  loading="lazy"
                  onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_AVATAR_URL; }}
                />
              </div>
              <h3>{winner.name}</h3>
              {winner.trainer ? <p className="hall-trainer">เทรนเนอร์ {winner.trainer}</p> : null}
              <p className="hall-wins"><Trophy size={15} aria-hidden="true" /> {winner.fans.toLocaleString()} Fans · {winner.wins.toLocaleString()} Win{winner.wins > 1 ? "s" : ""}</p>
              <div className="hall-latest">
                <img src={getRaceImage({ id: winner.latest.stage_key, name: winner.latest.stage_name })} alt="" loading="lazy" />
                <span><strong>{winner.latest.stage_name}</strong><small>{formatDate(winner.latest.finished_at)}</small></span>
              </div>
            </Reveal>
          ))}
        </ol>
      )}
    </section>
  );
}
