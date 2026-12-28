import { getRacePlacement } from "../utils/raceRecord.js";
import "../styles/raceFormList.css";

/** Total races plus 1st/2nd/3rd counts, using the same flat colours as the finish boxes. */
export default function RaceRecordSummary({ records }) {
  const counts = [0, 0, 0];
  records.forEach((record) => {
    const place = getRacePlacement(record);
    if (place <= 3 && place) counts[place - 1] += 1;
  });

  return (
    <dl className="race-summary" aria-label="สรุปผลการแข่งขัน">
      <div><dt>จำนวนการแข่ง</dt><dd>{records.length.toLocaleString()}</dd></div>
      {counts.map((count, index) => (
        <div key={index} className={`place-${index + 1}`}><dt>ที่ {index + 1}</dt><dd>{count.toLocaleString()}</dd></div>
      ))}
    </dl>
  );
}
