import { statMeta } from "../data/statMeta";
import { getGradeImage, statLetter } from "../utils/grade";
import { useGameConfig } from "../api/useGameConfig";
import StatRadar from "./StatRadar";
import useCountUp from "../hooks/useCountUp";

function CountValue({ value }) {
  return <>{useCountUp(value)}</>;
}

// Radar chart + one row per stat. Used on the profile sheet and as the live preview in the edit modal.
export default function StatOverview({ values }) {
  const { config } = useGameConfig();
  const max = config?.max_core_stat || 12;
  return (
    <div className="stat-overview">
      <StatRadar values={values} max={max} />
      <ul className="stat-overview-list">
        {statMeta.map(({ key, label, icon, soft, color }) => {
          const value = values?.[key] ?? 0;
          const letter = statLetter(value);
          return (
            <li className="stat-overview-row" key={key} data-stat={key}>
              <span className="stat-overview-icon" style={{ background: soft }}><img src={icon} alt="" /></span>
              <span className="stat-overview-body">
                <span className="stat-overview-name">{label}</span>
                <span className="stat-overview-bar"><i style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} /></span>
              </span>
              <img src={getGradeImage(letter)} alt={letter} className="grade-image" />
              <span className="stat-overview-value"><CountValue value={value} /></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
