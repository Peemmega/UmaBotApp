import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BOT_API_BASE } from "../api/playerApi";
import SkillFilters from "./SkillFilters";
import SkillCardContent from "./SkillCardContent";
import { DEFAULT_SKILL_CATEGORIES, EMPTY_SKILL_FILTERS, getSkillRarity, hasSkillFilters, matchesSkillFilters } from "../utils/skillFilters";
import "../styles/skillsPage.css";

const VIEW_STORAGE_KEY = "uma:profile-skill-view";
const VIEW_OPTIONS = [
  { value: "full", label: "แสดงผลสกิล" },
  { value: "name", label: "แค่ชื่อ" },
];

export default function ProfileSkillLibrary({ userId, username, readOnly = false }) {
  const [skills, setSkills] = useState([]);
  const [equippedSkills, setEquippedSkills] = useState({});
  const [acquiredSkillIds, setAcquiredSkillIds] = useState([]);
  const [canUseAllSkills, setCanUseAllSkills] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_SKILL_FILTERS);
  const [view, setView] = useState(() => (localStorage.getItem(VIEW_STORAGE_KEY) === "name" ? "name" : "full"));
  const [skillCategories, setSkillCategories] = useState(DEFAULT_SKILL_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [equipError, setEquipError] = useState("");
  const [savingSlot, setSavingSlot] = useState(null);

  const loadPlayerSkills = async (signal) => {
    const response = await fetch(`${BOT_API_BASE}/player/${encodeURIComponent(userId)}/skills`, { signal });
    if (!response.ok) throw new Error("ไม่สามารถโหลดสกิลของผู้เล่นได้");
    setEquippedSkills(await response.json());
  };

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();

    async function loadLibrary() {
      setLoading(true);
      setError("");
      try {
        const [catalogResponse, playerSkillsResponse, inventoryResponse, accessResponse] = await Promise.all([
          fetch(`${BOT_API_BASE}/skills?tag=all`, { signal: controller.signal }),
          fetch(`${BOT_API_BASE}/player/${encodeURIComponent(userId)}/skills`, { signal: controller.signal }),
          fetch(`${BOT_API_BASE}/player/${encodeURIComponent(userId)}/skill-inventory`, { signal: controller.signal }),
          fetch(`${BOT_API_BASE}/player/${encodeURIComponent(userId)}/skill-access`, { signal: controller.signal }),
        ]);
        if (!catalogResponse.ok || !playerSkillsResponse.ok || !inventoryResponse.ok) throw new Error("ไม่สามารถโหลดรายการสกิลได้");
        const [catalog, playerSkills, inventory, access] = await Promise.all([
          catalogResponse.json(), playerSkillsResponse.json(), inventoryResponse.json(), accessResponse.json(),
        ]);
        if (controller.signal.aborted) return;
        setSkills(Array.isArray(catalog) ? catalog : []);
        setEquippedSkills(playerSkills || {});
        setAcquiredSkillIds((inventory?.skills || []).map((skill) => String(skill.id || "").toLowerCase()));
        setCanUseAllSkills(access?.can_use_all === true);
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError.message || "เกิดข้อผิดพลาดระหว่างโหลดสกิล");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadLibrary();
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BOT_API_BASE}/skills/categories`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : DEFAULT_SKILL_CATEGORIES))
      .then(setSkillCategories)
      .catch((loadError) => { if (!controller.signal.aborted) console.error(loadError); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedSkill) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedSkill(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedSkill]);

  const ownedSkillIds = useMemo(() => new Set(
    [...acquiredSkillIds, ...Object.values(equippedSkills || {})
      .map((skill) => String(skill?.id || skill || "").trim().toLowerCase())
      .filter(Boolean)]
  ), [acquiredSkillIds, equippedSkills]);

  const filteredSkills = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return skills
      .filter((skill) => canUseAllSkills || getSkillRarity(skill.icon) === "common" || ownedSkillIds.has(String(skill.id || "").trim().toLowerCase()))
      .filter((skill) => matchesSkillFilters(skill, filters))
      .filter((skill) => !query || `${skill.name || ""} ${skill.id || ""} ${(skill.tags || []).join(" ")}`.toLocaleLowerCase().includes(query))
      .sort((left, right) => String(left.name || left.id).localeCompare(String(right.name || right.id), undefined, { numeric: true, sensitivity: "base" }));
  }, [canUseAllSkills, filters, ownedSkillIds, search, skills]);

  const equipSkill = async (slot) => {
    if (!selectedSkill) return;
    setSavingSlot(slot);
    setEquipError("");
    try {
      const response = await fetch(`${BOT_API_BASE}/player/skill/equip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: String(userId), username: username || "Unknown", slot, skill_id: selectedSkill.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "ติดตั้งสกิลไม่สำเร็จ");
      await loadPlayerSkills();
      setSelectedSkill(null);
    } catch (saveError) {
      setEquipError(saveError.message || "เชื่อมต่อ server ไม่ได้");
    } finally {
      setSavingSlot(null);
    }
  };

  return (
    <section className="profile-library-panel" aria-labelledby="profile-skill-title">
      <header className="profile-library-header">
        <div>
          <span>คลังสกิล</span>
          <h2 id="profile-skill-title">สกิลทั้งหมด</h2>
        </div>
        <strong>{filteredSkills.length} สกิล</strong>
      </header>

      <label className="profile-skill-search">
        <span>ค้นหาสกิล</span>
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาจากชื่อหรือรหัสสกิล" />
      </label>

      <div className="profile-skill-filters">
        <SkillFilters categories={skillCategories} filters={filters} onChange={setFilters} />
        {search.trim() || hasSkillFilters(filters) ? (
          <button type="button" className="profile-skill-filter-clear" onClick={() => { setSearch(""); setFilters(EMPTY_SKILL_FILTERS); }}>ล้างตัวกรอง</button>
        ) : null}
      </div>

      <div className="profile-skill-view" role="group" aria-label="รูปแบบการแสดงสกิล">
        {VIEW_OPTIONS.map((option) => (
          <button
            type="button"
            key={option.value}
            className={view === option.value ? "is-active" : ""}
            aria-pressed={view === option.value}
            onClick={() => { setView(option.value); localStorage.setItem(VIEW_STORAGE_KEY, option.value); }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? <p className="profile-page-status">กำลังโหลดรายการสกิล...</p> : error ? <p className="profile-page-status is-error">{error}</p> : filteredSkills.length ? (
        <div className="profile-skill-grid">
          {filteredSkills.map((skill) => {
            const open = () => { setEquipError(""); setSelectedSkill(skill); };
            return (
              <article
                className="ui-game-card skill-card"
                key={skill.id}
                role="button"
                tabIndex={0}
                aria-label={`ดูรายละเอียดสกิล ${skill.name || skill.id}`}
                onClick={open}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    open();
                  }
                }}
              >
                <SkillCardContent skill={skill} nameOnly={view === "name"} />
              </article>
            );
          })}
        </div>
      ) : <p className="profile-page-status">ไม่พบสกิลที่ตรงกับคำค้นหาหรือตัวกรอง</p>}

      {selectedSkill && createPortal(
        <div className="profile-skill-detail-backdrop" onMouseDown={() => setSelectedSkill(null)}>
          <section className="profile-skill-detail" role="dialog" aria-modal="true" aria-labelledby="profile-skill-detail-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="profile-skill-detail-close" onClick={() => setSelectedSkill(null)} aria-label="ปิดรายละเอียด">×</button>
            <SkillCardContent skill={selectedSkill} titleId="profile-skill-detail-title" />
            <div className="profile-skill-detail-footer">
            {canUseAllSkills || getSkillRarity(selectedSkill?.icon) === "common" || ownedSkillIds.has(String(selectedSkill.id || "").trim().toLowerCase()) ? (
              <div className="profile-skill-equip-slots">
                <strong>{readOnly ? "สถานะการติดตั้ง" : "ติดตั้งในช่อง"}</strong>
                {Object.entries(equippedSkills || {}).some(([, value]) => String(value?.id || "") === String(selectedSkill.id)) ? (
                  <span className="profile-skill-already-equipped">ติดตั้งอยู่ในช่อง {Object.entries(equippedSkills).find(([, value]) => String(value?.id || "") === String(selectedSkill.id))?.[0]?.replace("slot_", "")}</span>
                ) : readOnly ? <span className="profile-skill-already-equipped">ยังไม่ได้ติดตั้ง</span> : [1, 2, 3, 4].map((slot) => <button type="button" key={slot} disabled={savingSlot !== null} onClick={() => equipSkill(slot)}>{savingSlot === slot ? "กำลังบันทึก..." : `ช่อง ${slot}`}</button>)}
              </div>
            ) : <p className="profile-skill-lock-note">ต้องได้รับสกิลนี้ก่อนจึงจะติดตั้งได้</p>}
            {equipError ? <p className="profile-page-status is-error">{equipError}</p> : null}
            </div>
          </section>
        </div>,
        document.body
      )}
    </section>
  );
}
