import "../styles/skillsPage.css";
import { getSkillIcon } from "../utils/getSkillIcon";
import { playSound } from "../utils/soundManager";
import { SKILL_ICON_FILTERS, SKILL_RARITY_OPTIONS } from "../utils/skillFilters";

export default function SkillFilters({ categories, filters, onChange }) {
  const update = (changes) => {
    playSound("click");
    onChange({ ...filters, ...changes });
  };

  return (
    <>
      <div className="skill-category-filter-grid">
        <label className="skill-filter-select">
          <span>ความถนัดสกิล</span>
          <select value={filters.aptitude} onChange={(event) => update({ aptitude: event.target.value })}>
            {(categories.aptitude || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        <label className="skill-filter-select">
          <span>ผลของสกิล</span>
          <select value={filters.detail} onChange={(event) => update({ detail: event.target.value })}>
            {(categories.detail || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>

        <label className="skill-filter-select">
          <span>ความหายาก</span>
          <select value={filters.rarity} onChange={(event) => update({ rarity: event.target.value })}>
            {SKILL_RARITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      </div>

      <div className="skill-icon-filter" aria-label="กรองสกิลตามไอคอน">
        <span className="skill-icon-filter-label">ประเภทสกิล</span>
        <div className="skill-icon-filter-options">
          {SKILL_ICON_FILTERS.map(({ value, label, icon }) => {
            const isActive = filters.icons.includes(value);

            return (
              <button
                key={value}
                type="button"
                className={`skill-icon-filter-button${isActive ? " is-active" : ""}`}
                aria-label={label}
                aria-pressed={isActive}
                title={label}
                // Single choice: picking another icon replaces it, picking the same one clears it.
                onClick={() => update({ icons: isActive ? [] : [value] })}
              >
                {getSkillIcon(icon)}
              </button>
            );
          })}
          {filters.icons.length > 0 && (
            <button type="button" className="skill-icon-filter-reset" onClick={() => update({ icons: [] })}>
              ล้างไอคอน
            </button>
          )}
        </div>
      </div>
    </>
  );
}
