import { aptitudeRows } from "../data/dashboardConfig";
import AptitudeItem from "./AptitudeItem";
import StatOverview from "./StatOverview";
import horseshoeIcon from "../assets/icons/horseshoe.webp";

const EditIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 11h3v6H3zm5-7h3v13H8zm5 4h3v9h-3z" fill="currentColor" /></svg>
);

// Two equal panels: base stats (radar + list) and aptitudes. Each has the same header and action-button style.
export default function ProfileStatsSheet({
  player, kicker, aptitudeIcons, isEditStatsOpen, onToggleEdit,
  statsEditor = null, aptitudeAction = null, aptitudeEditor = null,
}) {
  return (
    <div className="stats-sheet">
      <section className="stats-panel" aria-labelledby="stats-panel-title">
        <header className="stats-panel-head">
          <div>
            <span className="stats-panel-kicker">{kicker}</span>
            <h2 id="stats-panel-title">ค่าสถานะพื้นฐาน</h2>
          </div>
          {onToggleEdit ? (
            <button type="button" className={`stats-panel-btn ${isEditStatsOpen ? "active" : ""}`} aria-expanded={isEditStatsOpen} onClick={onToggleEdit}>
              <EditIcon />{isEditStatsOpen ? "ปิดปรับแต่ง Stats" : "ปรับแต่ง Stats"}
            </button>
          ) : null}
        </header>
        {statsEditor}
        <StatOverview values={player} />
      </section>

      <section className="stats-panel" aria-labelledby="apt-panel-title">
        <header className="stats-panel-head">
          <div>
            <span className="stats-panel-kicker">Aptitudes</span>
            <h2 id="apt-panel-title"><img src={horseshoeIcon} alt="" className="aptitude-title-icon" />ค่าความถนัด</h2>
          </div>
          {aptitudeAction}
        </header>
        <div className="apt-groups">
          {aptitudeRows.map((row) => (
            <div className="apt-group" key={row.title} data-count={row.items.length}>
              <div className="apt-group-title">{row.title}</div>
              <div className="apt-group-items">
                {row.items.map((item) => (
                  <AptitudeItem key={item.key} label={item.label} value={player?.[item.key]} icon={aptitudeIcons[item.key]} />
                ))}
              </div>
            </div>
          ))}
        </div>
        {aptitudeEditor}
      </section>
    </div>
  );
}
