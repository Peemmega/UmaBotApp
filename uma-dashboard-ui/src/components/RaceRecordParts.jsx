/* Small pieces shared by the card and table views of race history. */

export function RaceRank({ place }) {
  return (
    <span className={`race-rank${place && place <= 3 ? ` place-${place}` : ""}`}>
      <span className="race-sr">อันดับ </span>{place ?? "–"}
    </span>
  );
}

export function RaceGrade({ grade }) {
  return grade ? <span className={`race-grade is-${grade.toLowerCase()}`}>{grade}</span> : null;
}

export function RaceType({ official }) {
  return <span className={`race-type is-${official ? "official" : "practice"}`}>{official ? "ทางการ" : "ซ้อม"}</span>;
}

export function RaceCourse({ race }) {
  if (!race.surface && !race.distance) return <span>–</span>;
  return (
    <span className="race-course">
      {race.surface && <abbr className={`race-surface is-${race.surface.key}`} title={race.surface.label}>{race.surface.short}</abbr>}
      {race.distance}
    </span>
  );
}

export function RaceWeather({ weather, showLabel = false }) {
  if (!weather) {
    return (
      <span className="race-weather is-unknown" title="ไม่มีข้อมูลสภาพอากาศ">
        {showLabel ? "ไม่มีข้อมูลอากาศ" : <><span aria-hidden="true">–</span><span className="race-sr">ไม่มีข้อมูลสภาพอากาศ</span></>}
      </span>
    );
  }
  return (
    <span className={`race-weather is-${weather.key}`} title={weather.label}>
      <weather.Icon size={showLabel ? 17 : 21} strokeWidth={2.2} aria-hidden="true" />
      <span className={showLabel ? undefined : "race-sr"}>{weather.label}</span>
    </span>
  );
}
