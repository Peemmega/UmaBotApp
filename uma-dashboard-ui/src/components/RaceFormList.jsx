import { getRaceImage } from "../utils/raceSchedule.js";
import { describeRaceRecord } from "../utils/raceRecord.js";
import { RaceCourse, RaceGrade, RaceRank, RaceType, RaceWeather } from "./RaceRecordParts";

/** Card view of race history: course art, race details, then finish and score. */
export default function RaceFormList({ records, onOpen, label }) {
  return (
    <ul className="race-form-list" aria-label={label}>
      {records.map((record, index) => {
        const race = describeRaceRecord(record);
        return (
          <li key={record.race_id || record.id || index}>
            <button type="button" className="race-form-card" onClick={() => onOpen?.(record)}>
              <span className="race-form-thumb"><img src={getRaceImage({ id: record?.stage_key, name: race.rawName })} alt="" loading="lazy" /></span>
              <span className="race-form-head">
                <span className="race-form-date">{race.date}<RaceType official={race.official} /></span>
                <strong className="race-form-title">{race.title} <RaceGrade grade={race.grade} /></strong>
              </span>
              <span className="race-form-meta">
                <RaceCourse race={race} />
                <RaceWeather weather={race.weather} showLabel />
                {race.style && <span>{race.style}</span>}
                {race.trainer && <span className="race-form-trainer">{race.trainer}</span>}
              </span>
              <span className="race-form-result">
                <RaceRank place={race.place} />
                {race.score !== null && <span className="race-form-score"><b>{race.score.toLocaleString()}</b> คะแนน</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
