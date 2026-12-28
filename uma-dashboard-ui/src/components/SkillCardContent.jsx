import witIcon from "../assets/icons/Wit.webp";
import { getSkillIcon } from "../utils/getSkillIcon";
import { describeRaceEffect } from "../utils/raceEffects";
import { renderTextWithIcons } from "../utils/renderTextWithIcons";
import { getSkillDisplayName, getSkillRarity } from "../utils/skillFilters";

// Header, trigger and effects of a skill card, shared by the skill data book and the profile.
export default function SkillCardContent({ skill, titleId, nameOnly = false }) {
  const effects = Array.isArray(skill.effects) ? skill.effects : [];

  return (
    <>
      <div className={`skill-top-row rarity-${getSkillRarity(skill.icon)}`}>
        <div className="skill-icon-box">{getSkillIcon(skill.icon)}</div>
        <div className="skill-title-block">
          <h3 id={titleId}>{titleId ? skill.name || skill.id : getSkillDisplayName(skill)}</h3>
          <div className="content-meta-row">
            {nameOnly ? null : <span>CD&nbsp; {skill.cooldown ?? 0}</span>}
            <span className="skill-cost">
              <img src={witIcon} alt="ค่า Wit ที่ใช้" />
              {skill.cost ?? 0}
            </span>
            {!nameOnly && skill.target ? <span>{skill.target}</span> : null}
          </div>
        </div>
      </div>

      {nameOnly ? null : <div className="skill-main-row">
        <div className="skill-content">
          {skill.trigger ? (
            <div className="skill-trigger">
              <strong>เงื่อนไข:</strong> {renderTextWithIcons(skill.trigger)}
            </div>
          ) : null}
          {effects.length ? (
            <div className="skill-effects">
              <strong>ผลของสกิล</strong>
              <ul>
                {effects.map((effect, index) => (
                  <li key={index}>{renderTextWithIcons(describeRaceEffect(effect))}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>}
    </>
  );
}
