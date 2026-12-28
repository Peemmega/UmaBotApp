import { avatarUrl, c, onAvatarError, raceCourse, raceDate, raceGrade, raceImage, raceTitle } from "./shared";

/* One official win. The name shown is the one recorded in the race. */
export default function RaceCard({ race, member, onOpen }) {
  const onMove = (event) => {
    if (event.pointerType === "touch") return;
    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    card.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    card.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    card.style.setProperty("--holo", `${x * 100}%`);
  };
  const onLeave = (event) => {
    event.currentTarget.style.removeProperty("--rx");
    event.currentTarget.style.removeProperty("--ry");
  };

  const onKeyDown = (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onOpen(race);
  };

  return (
    <article className={c("race-card")} onPointerMove={onMove} onPointerLeave={onLeave} role="button" tabIndex={0} aria-haspopup="dialog" onClick={() => onOpen(race)} onKeyDown={onKeyDown}>
      <div className={c("race-art")}>
        <img src={raceImage(race)} alt={race.stage_name} loading="lazy" />
        {raceGrade(race) ? <span className={c("race-grade")}>{raceGrade(race)}</span> : null}
      </div>
      <div className={c("race-body")}>
        <h3 title={race.stage_name}>{raceTitle(race)}</h3>
        <div className={c("race-meta")}>{raceCourse(race)}</div>
        <small className={c("muted")}>{raceDate(race)}</small>
      </div>
      <div className={c("race-winner")}>
        <div className={c("avatar")}><img src={avatarUrl(member?.image_url)} alt="" onError={onAvatarError} /></div>
        <div className={c("who")}>
          <small>ผู้ชนะ</small>
          <b>{race.uma_name}</b>
        </div>
        <span className={c("trophy")} aria-hidden="true">🏆</span>
      </div>
    </article>
  );
}
