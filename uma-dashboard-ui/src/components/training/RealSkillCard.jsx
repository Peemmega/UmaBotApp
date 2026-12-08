import { getSkillIcon } from "../../utils/getSkillIcon";
import witIcon from "../../assets/icons/Wit.webp";
import SkillText from "./SkillText";
import "../../styles/skillsPage.css";

/* Same card as the website's Skills page (ui-game-card skill-card): icon with rarity band, name, CD, cost, target,
   trigger and effects. `badge` adds a ribbon and `selected` an outline for the practice screens. */

function rarityOf(icon) {
  const key = String(icon || "");
  if (key.startsWith("Unique")) return "unique";
  if (key.endsWith("_rare")) return "rare";
  return "common";
}

export default function RealSkillCard({ skill, triggerText, effects, target = "ตัวเอง", selected = false, disabled = false, badge = null, title, onClick }) {
  const activate = () => { if (!disabled) onClick?.(skill); };
  return <article className={`ui-game-card skill-card tf-skill-real${selected ? " is-picked" : ""}${disabled ? " is-disabled" : ""}`} role="button" tabIndex={disabled ? -1 : 0}
    aria-pressed={selected} aria-disabled={disabled} aria-label={`${skill.name} ${selected ? "(เลือกอยู่)" : ""}`} title={title}
    onClick={activate} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activate(); } }}>
    {badge && <span className="tf-skill-badge">{badge}</span>}
    <div className={`skill-top-row rarity-${rarityOf(skill.icon)}`}>
      <div className="skill-icon-box">{getSkillIcon(skill.icon)}</div>
      <div className="skill-title-block">
        <h3>{skill.name}</h3>
        <div className="content-meta-row">
          <span>CD&nbsp; {skill.cooldown ?? 0}</span>
          <span className="skill-cost"><img src={witIcon} alt="ค่าใช้จ่าย" />{skill.cost ?? 0}</span>
          {target ? <span>{target}</span> : null}
        </div>
      </div>
    </div>
    <div className="skill-main-row">
      <div className="skill-content">
        <div className="skill-trigger"><strong>เงื่อนไข:</strong> {triggerText}</div>
        <div className="skill-effects">
          <strong>ผลของสกิล</strong>
          <ul>{effects.map((effect, index) => <li key={index}><SkillText text={effect} /></li>)}</ul>
        </div>
      </div>
    </div>
  </article>;
}
