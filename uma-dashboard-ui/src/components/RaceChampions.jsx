import { useEffect, useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { BOT_API_BASE } from "../api/playerApi";
import { DEFAULT_AVATAR_URL, toAbsoluteBotUrl } from "../utils/avatar";
import { describeRaceRecord } from "../utils/raceRecord.js";
import { RaceWeather } from "./RaceRecordParts";

const FETCH_LIMIT = 50;
const EARLIER_SHOWN = 4;

async function getJson(path, signal) {
  const response = await fetch(`${BOT_API_BASE}${path}`, { signal });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

const isMob = (id) => !id || String(id).startsWith("mob_");

function describeWinner(record) {
  return {
    ...describeRaceRecord({
      ...record,
      running_style: record.winner_running_style,
      trainer_name: record.winner_trainer_name,
      final_score: record.winner_score,
    }),
    id: String(record.winner_id || ""),
    name: record.winner_name || "ไม่ทราบชื่อ",
    legend: Boolean(record.is_legend),
  };
}

function Portrait({ src }) {
  return (
    <span className="race-champion-portrait">
      <img
        src={src || DEFAULT_AVATAR_URL}
        alt=""
        loading="lazy"
        onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_AVATAR_URL; }}
      />
    </span>
  );
}

/** Official winners of one course, newest first. Mount with key={stageKey} so state never leaks between courses. */
export default function RaceChampions({ stageKey, onOpen, onShowAll }) {
  const [state, setState] = useState({ status: "loading", records: [], total: 0 });
  const [portraits, setPortraits] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    // Official races are public, so practice results can never reach this list.
    const params = new URLSearchParams({ stage_key: stageKey, record_type: "official", limit: String(FETCH_LIMIT) });
    getJson(`/race-history?${params}`, controller.signal)
      .then((data) => {
        const records = Array.isArray(data?.races) ? data.races : [];
        setState({ status: "ready", records, total: Number(data?.total) || records.length });
        if (!records.some((record) => !isMob(record.winner_id))) return undefined;
        // Portraits are optional: the names still render without them.
        return getJson("/api/players/summary", controller.signal)
          .then((summary) => setPortraits(Object.fromEntries(
            (summary.players || []).map((player) => [String(player.id), toAbsoluteBotUrl(player.image_url)]),
          )))
          .catch(() => {});
      })
      .catch((error) => {
        if (error.name !== "AbortError") setState({ status: "error", records: [], total: 0 });
      });
    return () => controller.abort();
  }, [stageKey]);

  const { status, records, total } = state;
  const [latest, ...earlier] = records;
  const champion = latest ? describeWinner(latest) : null;
  // Counts are only true when every official race of the course was loaded.
  const complete = total <= records.length;
  const wins = champion && complete && !isMob(champion.id)
    ? records.filter((record) => String(record.winner_id) === champion.id).length
    : 0;

  return (
    <section className="race-detail-panel race-champions" aria-labelledby="race-champions-title">
      <h2 id="race-champions-title">ผู้ชนะรายการนี้</h2>
      <p className="race-detail-note">นับเฉพาะการแข่งทางการ{total > 0 ? ` · จัดแล้ว ${total.toLocaleString()} ครั้ง` : ""}</p>

      {!champion && (
        <p className="race-champions-empty" role="status">
          <Trophy size={26} aria-hidden="true" />
          {status === "loading" ? "กำลังโหลดผู้ชนะ..." : status === "error" ? "โหลดรายชื่อผู้ชนะไม่สำเร็จ" : "ยังไม่มีผู้ชนะ รอแชมป์คนแรกของรายการนี้"}
        </p>
      )}

      {champion && (
        <button type="button" className="race-champion" onClick={() => onOpen(latest)}>
          <Portrait src={portraits[champion.id]} />
          <span className="race-champion-copy">
            <span className="race-champion-label"><Trophy size={16} aria-hidden="true" /> แชมป์ล่าสุด · {champion.date}</span>
            <strong>{champion.name}</strong>
            {champion.trainer && <span>เทรนเนอร์ {champion.trainer}</span>}
            <span className="race-champion-meta">
              {champion.score !== null && <span><b>{champion.score.toLocaleString()}</b> คะแนน</span>}
              {champion.style && <span>{champion.style}</span>}
              {champion.weather && champion.weather.key !== "none" && <RaceWeather weather={champion.weather} showLabel />}
              {champion.legend && <span>Legend Race</span>}
              {wins > 1 && <span>ชนะรายการนี้ {wins} ครั้ง</span>}
            </span>
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}

      {earlier.length > 0 && (
        <ol className="race-champions-earlier" aria-label="ผู้ชนะก่อนหน้า">
          {earlier.slice(0, EARLIER_SHOWN).map((record) => {
            const winner = describeWinner(record);
            return (
              <li key={record.race_id}>
                <button type="button" onClick={() => onOpen(record)}>
                  <Portrait src={portraits[winner.id]} />
                  <span className="race-champions-name"><strong>{winner.name}</strong><small>{winner.date}{winner.legend ? " · Legend Race" : ""}</small></span>
                  {winner.score !== null && <span className="race-champions-score"><b>{winner.score.toLocaleString()}</b> คะแนน</span>}
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {total > EARLIER_SHOWN + 1 && (
        <button type="button" className="race-champions-all" onClick={onShowAll}>ดูผู้ชนะทั้งหมดในประวัติ</button>
      )}
    </section>
  );
}
