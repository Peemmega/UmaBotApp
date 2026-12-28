import { packRange, sunnyCost } from "../data/systemGuideRules.json";
import { getCourseWeather } from "../utils/raceCourseInfo.js";
import { RaceWeather } from "./RaceRecordParts";

const EFFECTS = {
  warm: "ไม่มีผลต่อการแข่ง",
  sunny: `ใช้ Stamina เพิ่ม ${sunnyCost} ต่อ Run`,
  rainy: "มีเลนเปียก 2 เลน ความเร่งในเลนนั้นลดลงครึ่งหนึ่ง",
  snowy: `ระยะ In Pack ลดจาก ${packRange} เหลือ ${packRange - 5}`,
};

/** Weather a course can roll, with odds when the API sends them. Renders nothing without data. */
export default function RaceCourseWeather({ race }) {
  const weather = getCourseWeather(race);
  if (!weather.length) return null;
  const hasOdds = weather[0].percent !== null;

  return (
    <section className="race-detail-panel race-detail-weather" aria-labelledby="race-weather-title">
      <h2 id="race-weather-title">สภาพอากาศที่เป็นไปได้</h2>
      <p className="race-detail-note">
        {hasOdds ? "โอกาสเมื่อห้องแข่งตั้งสภาพอากาศเป็น “สุ่ม”" : "เมื่อห้องแข่งตั้งสภาพอากาศเป็น “สุ่ม”"}
      </p>
      <ul>
        {weather.map((item) => (
          <li key={item.key} className={`is-${item.key}`}>
            <RaceWeather weather={item} showLabel />
            {hasOdds && <strong>{item.percent}%</strong>}
            {hasOdds && <span className="race-detail-odds" aria-hidden="true"><i style={{ width: `${item.percent}%` }} /></span>}
            <small>{EFFECTS[item.key]}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
