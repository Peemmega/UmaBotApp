import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus, X } from "lucide-react";
import "../../styles/skillsPage.css";
import Toast from "../../components/Toast";
import { BOT_API_BASE } from "../../api/playerApi";

import { playSound } from "../../utils/soundManager";

import { getSkillIcon } from "../../utils/getSkillIcon";
import SkillFilters from "../../components/SkillFilters";
import SkillCardContent from "../../components/SkillCardContent";
import { DEFAULT_SKILL_CATEGORIES, EMPTY_SKILL_FILTERS, getSkillRarity, hasSkillFilters, matchesSkillFilters } from "../../utils/skillFilters";
import { describeRaceEffect } from "../../utils/raceEffects";
import { renderTextWithIcons } from "../../utils/renderTextWithIcons";
import { Badge, Button, GameCard, SearchInput, SectionHeader } from "../../components/ui";
import { StaggerContainer, StaggerItem } from "../../components/AnimatedStagger";

const SKILL_SLOTS = [1, 2, 3, 4];
const normalizeSkillId = (id) => String(id || "").trim().toLowerCase();

export default function SkillsPage({ userId, username, onSkillEquipped }) {
  const [skills, setSkills] = useState([]);
  const [skillCategories, setSkillCategories] = useState(DEFAULT_SKILL_CATEGORIES);
  const [filters, setFilters] = useState(EMPTY_SKILL_FILTERS);
  const [search, setSearch] = useState("");
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [toast, setToast] = useState(null);
  const [equippedSkills, setEquippedSkills] = useState({});

  useEffect(() => {
    const closeOverlays = () => setSelectedSkill(null);
    window.addEventListener("uma:close-overlays", closeOverlays);
    return () => window.removeEventListener("uma:close-overlays", closeOverlays);
  }, []);

  const loadEquippedSkills = async () => {
    if (!userId) return;
    try {
      const res = await fetch(`${BOT_API_BASE}/player/${userId}/skills`);
      if (res.ok) setEquippedSkills(await res.json());
    } catch (error) {
      console.error(error);
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type });

    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const hasActiveFilters = Boolean(search.trim()) || hasSkillFilters(filters);

  const resetFilters = () => {
    playSound("click");
    setSearch("");
    setFilters(EMPTY_SKILL_FILTERS);
  };

  useEffect(() => {
    fetch(`${BOT_API_BASE}/skills/categories`)
      .then((res) => res.json())
      .then((data) => setSkillCategories(data))
      .catch(console.error);

    fetch(`${BOT_API_BASE}/skills?tag=all`)
      .then((res) => res.json())
      .then((data) => setSkills(data))
      .catch(console.error);
    loadEquippedSkills();
  }, []);

    const equipSkill = async (slot) => {
      if (!selectedSkill) return;

      try {
        const res = await fetch(`${BOT_API_BASE}/player/skill/equip`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: String(userId),
            username: username || "Unknown",
            slot,
            skill_id: selectedSkill.id,
          }),
        });

        const data = await res.json();

        if (!res.ok) {
          showToast(data.detail || "ติดตั้งสกิลไม่สำเร็จ", "error");
          return;
        }

        showToast(data.message || "ติดตั้งสกิลสำเร็จ", "success");
        playSound("open");

        await loadEquippedSkills();
        onSkillEquipped?.();

        setSelectedSkill(null);
      } catch (err) {
        console.error(err);
        showToast("เชื่อมต่อ server ไม่ได้", "error");
      }
    };

  const filteredSkills = useMemo(() => {
    return skills.filter((skill) => {
      const q = search.toLowerCase();

      const matchSearch =
        skill.name.toLowerCase().includes(q) ||
        skill.id.toLowerCase().includes(q) ||
        skill.tags?.some((tag) => tag.toLowerCase().includes(q))

      return matchSearch && matchesSkillFilters(skill, filters);
    }).sort((left, right) => (
      String(left.name || left.id || "").localeCompare(
        String(right.name || right.id || ""),
        undefined,
        { numeric: true, sensitivity: "base" }
      )
    ));
  }, [skills, search, filters]);

  const skillDetailsById = useMemo(
    () => new Map(skills.map((skill) => [String(skill.id), skill])),
    [skills]
  );

  // The server rejects a skill that is already in any slot.
  const equippedSlot = selectedSkill
    ? SKILL_SLOTS.find((slot) => normalizeSkillId(equippedSkills[`slot_${slot}`]?.id) === normalizeSkillId(selectedSkill.id))
    : undefined;

  return (
    <section className="skills-page">
      <GameCard className="page-control-card skills-page-card">
        <SectionHeader
          level={1}
          title="รายการ Skills ทั้งหมด"
          kicker="คลังสกิล"
          action={<Badge>{filteredSkills.length} สกิล</Badge>}
        />

        <div className="skills-toolbar">
          <div className="skills-search-row">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อสกิล / id / แท็ก..."
            />
            <Button
              variant="ghost"
              className="skills-reset-filters"
              disabled={!hasActiveFilters}
              onClick={resetFilters}
            >
              ล้างตัวกรอง
            </Button>
          </div>

          <SkillFilters categories={skillCategories} filters={filters} onChange={setFilters} />
        </div>
      </GameCard>
      

      {filteredSkills.length === 0 ? (
        <StaggerContainer>
          <StaggerItem>
            <GameCard className="page-empty-state">
              <strong>ไม่พบสกิล</strong>
              <span>ลองใช้คำค้นหรือแท็กอื่น</span>
            </GameCard>
          </StaggerItem>
        </StaggerContainer>
      ) : (
        <StaggerContainer className="skills-grid" key={`${JSON.stringify(filters)}-${search}`}>
          {filteredSkills.map((skill) => (
          <StaggerItem
            as="article"
            className="ui-game-card skill-card"
            key={skill.id}
            role="button"
            tabIndex={0}
            aria-label={`ดูรายละเอียดสกิล ${skill.name || skill.id}`}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                playSound("open");
                setSelectedSkill(skill);
              }
            }}
            onClick={() => {
              playSound("open");
              setSelectedSkill(skill);
            }}
          >
            <SkillCardContent skill={skill} />
          </StaggerItem>
          ))}
        </StaggerContainer>
      )}

      {selectedSkill && createPortal(
        <div className="skill-equip-backdrop" onClick={() => setSelectedSkill(null)}>
          <div
            className="skill-equip-modal skill-equip-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="skill-equip-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="skill-equip-close"
              aria-label="ปิดหน้าต่างติดตั้งสกิล"
              onClick={() => {
                playSound("close");
                setSelectedSkill(null);
              }}
            >
              <X size={18} aria-hidden="true" />
            </button>

            <div className="skill-equip-scroll">
              <SkillCardContent skill={selectedSkill} titleId="skill-equip-dialog-title" />

              <div className="skill-equip-picker">
                {equippedSlot ? (
                  <p className="skill-equip-hint is-equipped">
                    <Check size={16} aria-hidden="true" />
                    <span>สกิลนี้ติดตั้งอยู่ในช่อง {equippedSlot} แล้ว ติดตั้งซ้ำในช่องอื่นไม่ได้</span>
                  </p>
                ) : (
                  <p className="skill-equip-hint">เลือกช่องที่ต้องการติดตั้งสกิลนี้</p>
                )}

                <div className="skill-equip-slots">
                  {SKILL_SLOTS.map((slot) => {
                    const currentSkill = equippedSkills[`slot_${slot}`];
                    return (
                      <EquipSlotCard
                        key={slot}
                        slot={slot}
                        skill={currentSkill ? skillDetailsById.get(String(currentSkill.id)) || currentSkill : null}
                        isSelected={slot === equippedSlot}
                        onEquip={equippedSlot ? null : () => {
                          playSound("open");
                          equipSkill(slot);
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {toast && (
              <Toast
                message={toast.message}
                type={toast.type}
                onClose={() => setToast(null)}
              />
            )}
            
    </section>
  );
}

// One of the four loadout slots: the skill it holds (or an empty state) and the action for it.
function EquipSlotCard({ slot, skill, isSelected, onEquip }) {
  const state = isSelected ? "is-selected" : skill ? "is-filled" : "is-empty";

  return (
    <div className={`skill-equip-card ${state}`}>
      <div className={`skill-equip-card-head${skill ? ` rarity-${getSkillRarity(skill.icon)}` : ""}`}>
        <div className="skill-icon-box">
          {skill ? getSkillIcon(skill.icon) : <Plus size={18} aria-hidden="true" />}
        </div>
        <div className="skill-equip-card-title">
          <span>ช่อง {slot}</span>
          <strong>{skill ? skill.name || skill.id : "ว่าง"}</strong>
        </div>
      </div>

      {skill ? <SkillDetail skill={skill} /> : null}

      {isSelected ? (
        <p className="skill-equip-card-status"><Check size={16} aria-hidden="true" /> ติดตั้งอยู่</p>
      ) : onEquip ? (
        <Button
          variant={skill ? "secondary" : "primary"}
          className="skill-equip-card-action"
          onClick={onEquip}
        >
          {skill ? `แทนที่สกิลในช่อง ${slot}` : `ใส่ในช่อง ${slot}`}
        </Button>
      ) : null}
    </div>
  );
}

function SkillDetail({ skill }) {
  const effects = Array.isArray(skill.effects) ? skill.effects : [];
  if (!skill.trigger && !effects.length) return null;

  return (
    <div className="skill-equip-card-detail">
      {skill.trigger ? <p><b>เงื่อนไข:</b> {renderTextWithIcons(skill.trigger)}</p> : null}
      {effects.length ? <ul>{effects.map((effect, index) => <li key={index}>{renderTextWithIcons(describeRaceEffect(effect))}</li>)}</ul> : null}
    </div>
  );
}
