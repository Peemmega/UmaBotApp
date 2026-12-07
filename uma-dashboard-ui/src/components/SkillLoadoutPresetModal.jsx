import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BOT_API_BASE } from "../api/playerApi";
import { getSkillIcon } from "../utils/getSkillIcon";
import { playSound } from "../utils/soundManager";
import "./SkillLoadoutPresetModal.css";

const PRESET_SLOTS = [1, 2, 3];

async function presetRequest(path, options) {
  const response = await fetch(`${BOT_API_BASE}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Preset request failed");
  return data;
}

function SkillChip({ skill, index }) {
  return (
    <div className={`skill-preset-chip${skill ? "" : " is-empty"}`} title={skill?.name || "ว่าง"}>
      <span className="skill-preset-chip-index">{index + 1}</span>
      {skill ? (
        <>
          <div className="skill-icon-box">{getSkillIcon(skill.icon)}</div>
          <span className="skill-preset-chip-name">{skill.name}</span>
          <span className="skill-loadout-cd">{skill.cost ?? 0}</span>
        </>
      ) : <span className="skill-loadout-empty">ว่าง</span>}
    </div>
  );
}

export default function SkillLoadoutPresetModal({ userId, currentSkillIds, onClose, onApplied }) {
  const [presets, setPresets] = useState([]);
  const [skillCatalog, setSkillCatalog] = useState([]);
  const [names, setNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [busySlot, setBusySlot] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const notify = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  const loadPresets = async () => {
    setLoading(true);
    try {
      const [data, allSkills] = await Promise.all([
        presetRequest(`/player/${userId}/skill-loadout-presets`),
        presetRequest("/skills?tag=all"),
      ]);
      const nextPresets = Array.isArray(data.presets) ? data.presets : [];
      setPresets(nextPresets);
      setSkillCatalog(Array.isArray(allSkills) ? allSkills : []);
      setNames((current) => {
        const next = { ...current };
        nextPresets.forEach((preset) => {
          next[preset.slot] = preset.name;
        });
        return next;
      });
    } catch (error) {
      notify(String(error.message || error), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPresets();
  }, [userId]);

  useEffect(() => {
    const closeOnEscape = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const savePreset = async (slot, hasPreset) => {
    if (busySlot !== null) return;
    if (hasPreset && !window.confirm(`บันทึกทับ preset ช่อง ${slot} ด้วยสกิลที่ติดตั้งอยู่ตอนนี้?`)) return;
    setBusySlot(slot);
    notify("");
    try {
      const name = names[slot]?.trim() || `Preset ${slot}`;
      await presetRequest(`/player/${userId}/skill-loadout-presets/${slot}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, skill_ids: currentSkillIds }),
      });
      playSound("save");
      notify(`บันทึก ${name} แล้ว`, "success");
      await loadPresets();
    } catch (error) {
      notify(String(error.message || error), "error");
    } finally {
      setBusySlot(null);
    }
  };

  const applyPreset = async (slot) => {
    if (busySlot !== null) return;
    setBusySlot(slot);
    notify("");
    try {
      const data = await presetRequest(`/player/${userId}/skill-loadout-presets/${slot}/apply`, {
        method: "POST",
      });
      playSound("open");
      onApplied?.(data.preset);
      notify(`โหลด ${data.preset?.name || `Preset ${slot}`} แล้ว`, "success");
    } catch (error) {
      notify(String(error.message || error), "error");
    } finally {
      setBusySlot(null);
    }
  };

  const deletePreset = async (slot) => {
    if (busySlot !== null) return;
    if (!window.confirm(`ลบ preset ช่อง ${slot}?`)) return;
    setBusySlot(slot);
    notify("");
    try {
      await presetRequest(`/player/${userId}/skill-loadout-presets/${slot}`, { method: "DELETE" });
      playSound("close");
      setNames((current) => {
        const next = { ...current };
        delete next[slot];
        return next;
      });
      notify("ลบ preset แล้ว", "success");
      await loadPresets();
    } catch (error) {
      notify(String(error.message || error), "error");
    } finally {
      setBusySlot(null);
    }
  };

  const sameLoadout = (skillIds) =>
    currentSkillIds.length === skillIds.length &&
    currentSkillIds.every((id, index) => (id || null) === (skillIds[index] || null));

  const presetBySlot = new Map(presets.map((preset) => [preset.slot, preset]));
  const skillById = useMemo(
    () => new Map(skillCatalog.map((skill) => [String(skill.id), skill])),
    [skillCatalog]
  );

  return createPortal(
    <div className="skill-preset-backdrop" onMouseDown={onClose}>
      <section
        className="skill-preset-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="skill-preset-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="skill-preset-header">
          <div>
            <span>Skill Loadout</span>
            <h2 id="skill-preset-title">ชุดสกิลที่บันทึกไว้</h2>
            <p>เก็บชุดสกิลที่ใช้บ่อยได้ {PRESET_SLOTS.length} ชุด สลับได้ในคลิกเดียว</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close presets">×</button>
        </header>

        <div className="skill-preset-current">
          <span className="skill-preset-current-label">กำลังใช้อยู่</span>
          <div className="skill-preset-chips">
            {currentSkillIds.map((skillId, index) => (
              <SkillChip key={index} index={index} skill={skillId ? skillById.get(String(skillId)) : null} />
            ))}
          </div>
        </div>

        {message ? <p className={`skill-preset-message is-${messageType}`} role="status">{message}</p> : null}

        <div className="skill-preset-list">
          {PRESET_SLOTS.map((slot) => {
            const preset = presetBySlot.get(slot);
            const isBusy = busySlot !== null;
            const skillIds = preset?.skill_ids || [];
            const isActive = preset ? sameLoadout(skillIds) : false;

            return (
              <article className={`skill-preset-item${isActive ? " is-active" : ""}${preset ? "" : " is-empty"}`} key={slot}>
                <div className="skill-preset-item-head">
                  <span className="skill-preset-slot">{slot}</span>
                  <input
                    className="skill-preset-name"
                    aria-label={`ชื่อ preset ช่อง ${slot}`}
                    value={names[slot] ?? preset?.name ?? `Preset ${slot}`}
                    maxLength={32}
                    onChange={(event) => setNames((current) => ({ ...current, [slot]: event.target.value }))}
                  />
                  {isActive ? <span className="skill-preset-badge">ใช้งานอยู่</span> : null}
                </div>

                {preset ? (
                  <div className="skill-preset-chips">
                    {skillIds.map((skillId, index) => (
                      <SkillChip key={`${slot}-${index}`} index={index} skill={skillId ? skillById.get(String(skillId)) : null} />
                    ))}
                  </div>
                ) : (
                  <p className="skill-preset-empty">ช่องว่าง — กด "บันทึก" เพื่อเก็บสกิลที่ใช้อยู่ตอนนี้</p>
                )}

                <div className="skill-preset-actions">
                  {preset ? (
                    <button type="button" onClick={() => applyPreset(slot)} disabled={isBusy || isActive}>
                      {busySlot === slot ? "กำลังโหลด..." : "ใช้ชุดนี้"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={preset ? "is-secondary" : ""}
                    onClick={() => savePreset(slot, Boolean(preset))}
                    disabled={isBusy}
                  >
                    {preset ? "บันทึกทับ" : "บันทึก"}
                  </button>
                  {preset ? <button type="button" className="is-danger" onClick={() => deletePreset(slot)} disabled={isBusy}>ลบ</button> : null}
                </div>
              </article>
            );
          })}
        </div>

        {loading ? <p className="skill-preset-loading">กำลังโหลด preset...</p> : null}
      </section>
    </div>,
    document.body
  );
}
