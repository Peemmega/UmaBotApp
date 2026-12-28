import { describeRaceRecord } from "../utils/raceRecord.js";
import { RaceCourse, RaceGrade, RaceRank, RaceType, RaceWeather } from "./RaceRecordParts";

/** Race-record table view: one bordered row per race, race column stays in place when scrolled. */
export default function RaceFormTable({ records, onOpen, label }) {
  return (
    <div className="race-table-scroll">
      <table className="race-table" aria-label={label}>
        <thead>
          <tr>
            <th scope="col" className="race-table-race">รายการแข่ง</th>
            <th scope="col">อันดับ</th>
            <th scope="col">อากาศ</th>
            <th scope="col">สนาม</th>
            <th scope="col">เทิร์น</th>
            <th scope="col">แผน</th>
            <th scope="col">คะแนน</th>
            <th scope="col">เทรนเนอร์</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record, index) => {
            const race = describeRaceRecord(record);
            return (
              <tr key={record.race_id || record.id || index} onClick={() => onOpen?.(record)}>
                <th scope="row" className="race-table-race">
                  <span className="race-table-date">{race.date}<RaceType official={race.official} /></span>
                  {/* No handler of its own: click and Enter/Space bubble to the row. */}
                  <button type="button" className="race-table-open"><span>{race.title}</span> <RaceGrade grade={race.grade} /></button>
                </th>
                <td className={`race-table-rank${race.place && race.place <= 3 ? ` place-${race.place}` : ""}`}><RaceRank place={race.place} /></td>
                <td><RaceWeather weather={race.weather} /></td>
                <td><RaceCourse race={race} /></td>
                <td>{race.turns ?? "–"}</td>
                <td>{race.style || "–"}</td>
                <td className="race-table-score">{race.score === null ? "–" : race.score.toLocaleString()}</td>
                <td className="race-table-trainer">{race.trainer || "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
