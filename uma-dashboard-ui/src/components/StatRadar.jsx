import { statMeta } from "../data/statMeta";

const SIZE = 320;
const C = SIZE / 2;
const R = 92; // pentagon radius at max stat
const ICON_R = 134; // distance of the stat badges from the centre
const BADGE = 21;

const point = (index, radius) => {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / statMeta.length;
  return [C + radius * Math.cos(angle), C + radius * Math.sin(angle)];
};
const toPoints = (radii) => radii.map((r, i) => point(i, r).join(",")).join(" ");

export default function StatRadar({ values, max = 12, className = "" }) {
  const safeMax = Math.max(1, max);
  const total = statMeta.reduce((sum, { key }) => sum + (Number(values?.[key]) || 0), 0);
  const dataRadii = statMeta.map(({ key }) => R * Math.min(1, Math.max(0, (Number(values?.[key]) || 0) / safeMax)));

  return (
    <svg className={`stat-radar ${className}`.trim()} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`ค่าสถานะรวม ${total}`}>
      {[1, 2 / 3, 1 / 3].map((ratio) => (
        <polygon key={ratio} className={ratio === 1 ? "stat-radar-outline" : "stat-radar-ring"} points={toPoints(statMeta.map(() => R * ratio))} />
      ))}
      {statMeta.map((_, i) => {
        const [x, y] = point(i, R);
        return <line key={i} className="stat-radar-ring" x1={C} y1={C} x2={x} y2={y} />;
      })}
      <polygon className="stat-radar-area" points={toPoints(dataRadii)} />
      {statMeta.map(({ key, icon, color }, i) => {
        const [x, y] = point(i, ICON_R);
        return (
          <g key={key}>
            <circle cx={x} cy={y} r={BADGE} fill={color} />
            <image href={icon} x={x - 14} y={y - 14} width="28" height="28" />
          </g>
        );
      })}
      <text className="stat-radar-total" x={C} y={C} textAnchor="middle" dominantBaseline="central">{total}</text>
    </svg>
  );
}
