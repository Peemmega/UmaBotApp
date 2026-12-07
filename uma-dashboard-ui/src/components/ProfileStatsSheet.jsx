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
      <div className="stats-sheet-head">
        <SectionHeader title="ค่าสถานะพื้นฐาน" kicker={kicker} className="profile-section-header" />
        {onToggleEdit ? (
          <button type="button" className={`update-stats-btn ${isEditStatsOpen ? "active" : ""}`} aria-expanded={isEditStatsOpen} onClick={onToggleEdit}>
            <svg className="update-stats-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 11h3v6H3zm5-7h3v13H8zm5 4h3v9h-3z" fill="currentColor" /></svg>
            {isEditStatsOpen ? "ปิดปรับแต่ง Stats" : "ปรับแต่ง Stats"}
          </button>
        ) : null}
      </div>
      {statsEditor}

      <div className="stats-sheet-body">
        <StatOverview values={player} />

        <aside className="stats-sheet-apt" aria-label="ค่าความถนัด">
          <div className="stats-sheet-aptitude-title">
            <h2><img src={horseshoeIcon} alt="" className="aptitude-title-icon" />ค่าความถนัด</h2>
            {aptitudeAction}
          </div>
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
        </aside>
      </div>
    </section>
  );
}
