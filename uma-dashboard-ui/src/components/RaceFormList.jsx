import { Cloud, CloudRain, CloudSun, Sun } from "lucide-react";
import { getRaceImage } from "../utils/raceSchedule.js";
import "../styles/raceFormList.css";

const WEATHER = {
  sunny: { Icon: Sun, label: "แดดจัด" },
  warm: { Icon: CloudSun, label: "อบอุ่น" },
  rainy: { Icon: CloudRain, label: "ฝนตก" },
  none: { Icon: Cloud, label: "ไม่มีสภาพอากาศ" },
};

function placement(record) {
  const value = Number(record?.final_rank ?? record?.placement ?? record?.rank ?? record?.position ?? record?.place);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH-u-nu-latn", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function raceTitle(record) {
  return record?.stage_name || record?.race_name || record?.name || record?.stage_key || "รายการแข่ง";
}

/** Card list styled after the "Recent Form" layout: course art, title, meta, rank badge. */
export default function RaceFormList({ records, onOpen, getKey, label = "ประวัติการแข่ง" }) {
  return (
    <ul className="race-form-list" aria-label={label}>
      {records.map((record, index) => {
        const title = raceTitle(record);
        const place = placement(record);
        const score = Number(record?.final_score ?? record?.score);
        const image = getRaceImage({ id: record?.stage_key, name: title });
        const official = record?.record_type === "official";
        const meta = [formatDate(record?.finished_at || record?.date), record?.track, record?.distance ? (/^\d+$/.test(String(record.distance)) ? `${record.distance}m` : String(record.distance)) : null]
          .filter((part) => part && part !== "-").join(" · ");
        const weather = WEATHER[record?.weather];
        const sub = [
          Number.isFinite(score) ? `${score.toLocaleString()} คะแนน` : null,
          record?.trainer_name || null,
        ].filter(Boolean).join(" · ");
        return (
          <li key={getKey ? getKey(record, index) : record.race_id || record.id || `${title}-${index}`}>
            <button type="button" className="race-form-card" onClick={() => onOpen?.(record)}>
              <span className="race-form-thumb"><img src={image} alt="" loading="lazy" /></span>
              <span className="race-form-body">
                <span className="race-form-title-row">
                  <strong className="race-form-title">{title}</strong>
                  <span className={`race-form-type is-${official ? "official" : "practice"}`}>{official ? "ทางการ" : "ซ้อม"}</span>
                </span>
                <span className="race-form-meta">
                  {meta || "-"}
                  {weather && (
                    <>
                      {" · "}
                      <span className={`race-form-weather is-${record.weather}`}>
                        <weather.Icon size={16} aria-hidden="true" />{weather.label}
                      </span>
                    </>
                  )}
                </span>
                <span className="race-form-result">
                  <b className={`race-form-rank${place && place <= 3 ? ` place-${place}` : ""}`}>{place ?? "-"}</b>
                  {sub && <span className="race-form-sub">{sub}</span>}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
