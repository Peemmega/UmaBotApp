import { aptitudeRows } from "../data/dashboardConfig";
import { SectionHeader } from "./ui";
import AptitudeItem from "./AptitudeItem";
import StatOverview from "./StatOverview";
import horseshoeIcon from "../assets/icons/horseshoe.webp";

// Base stats (radar + list) and aptitudes in a single sheet; the edit button sits on the divider between them.
export default function ProfileStatsSheet({
  player, kicker, aptitudeIcons, isEditStatsOpen, onToggleEdit,
  statsEditor = null, aptitudeAction = null, aptitudeEditor = null,
}) {
  return (
    <section className="sheet-card main-stats-card padding_container stats-sheet">
      <SectionHeader title="ค่าสถานะพื้นฐาน" kicker={kicker} className="profile-section-header" />
      <StatOverview values={player} />

      <div className="stats-sheet-divider">
        {onToggleEdit ? (
          <button type="button" className={`update-stats-btn ${isEditStatsOpen ? "active" : ""}`} aria-expanded={isEditStatsOpen} onClick={onToggleEdit}>
            <svg className="update-stats-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 11h3v6H3zm5-7h3v13H8zm5 4h3v9h-3z" fill="currentColor" /></svg>
            {isEditStatsOpen ? "ปิดปรับแต่ง Stats" : "ปรับแต่ง Stats"}
          </button>
        ) : null}
      </div>
      {statsEditor}

      <div className="title-banner stats-sheet-aptitude-title">
        <h2><img src={horseshoeIcon} alt="" className="aptitude-title-icon" />ค่าความถนัด</h2>
        {aptitudeAction}
      </div>
      <div className="padding-content">
        <div className="aptitude-table">
          {aptitudeRows.map((row) => (
            <div className="aptitude-row" key={row.title}>
              <div className="aptitude-row-title">{row.title}</div>
              <div className="aptitude-row-items">
                {row.items.map((item) => (
                  <AptitudeItem key={item.key} label={item.label} value={player?.[item.key]} icon={aptitudeIcons[item.key]} />
                ))}
              </div>
            </div>
          ))}
        </div>
        {aptitudeEditor}
      </div>
    </section>
  );
}
