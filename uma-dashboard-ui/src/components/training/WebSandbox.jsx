import { useEffect, useState } from "react";
import { Minus, Plus, RotateCcw, Star } from "lucide-react";
import { BOT_API_BASE } from "../../api/playerApi";
import rules from "../../data/systemGuideRules.json";
import { getSkillIcon } from "../../utils/getSkillIcon";
import { describeRaceEffect } from "../../utils/raceEffects";
import { Button, Dialog } from "../ui";
import RealSkillCard from "./RealSkillCard";
import editIcon from "../../assets/icons/change_icon.webp";
import profileZoneImage from "../../assets/bg/Profile_Zone.webp";
import "../../styles/skillsPage.css";
import "../../styles/profilePage.css";

/* Practice versions of the real website screens, built from the same class names:
   Skills page (pick a skill card, choose a slot in the modal) and Profile Zone panel (edit modal). Nothing is saved. */

const SLOT_COUNT = 4;
const FALLBACK_SKILLS = [
  { id: "sample_1", name: "สกิลตัวอย่าง: เพิ่มความเร็ว", icon: "velocity", cost: 30, cooldown: 2, target: "ตัวเอง", trigger: "ใช้ได้ทุกเทิร์น", effects: [] },
  { id: "sample_2", name: "สกิลตัวอย่าง: เร่งความเร่ง", icon: "acceleration", cost: 40, cooldown: 3, target: "ตัวเอง", trigger: "ใช้ได้ทุกเทิร์น", effects: [] },
  { id: "sample_3", name: "สกิลตัวอย่าง: ฟื้น Stamina", icon: "stamina", cost: 35, cooldown: 3, target: "ตัวเอง", trigger: "ใช้ได้ทุกเทิร์น", effects: [] },
  { id: "sample_4", name: "สกิลตัวอย่าง: นำทาง", icon: "navigation", cost: 25, cooldown: 2, target: "ตัวเอง", trigger: "ใช้ได้ทุกเทิร์น", effects: [] },
  { id: "sample_5", name: "สกิลตัวอย่าง: Passive", icon: "passive", cost: 20, cooldown: 0, target: "ตัวเอง", trigger: "ทำงานอัตโนมัติ", effects: [] },
  { id: "sample_6", name: "สกิลตัวอย่าง: พุ่งปลายทาง", icon: "velocity", cost: 50, cooldown: 4, target: "ตัวเอง", trigger: "ใช้ได้ทุกเทิร์น", effects: [] },
];

// A few skills per icon family so the practice list stays short but varied.
function pickVariety(list) {
  const perIcon = new Map();
  const picked = [];
  for (const skill of list) {
    if (!skill?.id || !skill?.name) continue;
    const used = perIcon.get(skill.icon) ?? 0;
    if (used >= 2) continue;
    perIcon.set(skill.icon, used + 1);
    picked.push(skill);
    if (picked.length >= 8) break;
  }
  return picked;
}

function effectLines(skill) {
  if (!Array.isArray(skill?.effects)) return [];
  return skill.effects.map((effect) => { try { return describeRaceEffect(effect); } catch { return null; } }).filter(Boolean);
}

function SkillDetail({ skill, className = "" }) {
  const lines = effectLines(skill);
  return <div className={`skill-detail-summary ${className}`}>
    {skill.trigger ? <span><b>เงื่อนไข:</b> {String(skill.trigger)}</span> : null}
    {lines.length ? <ul>{lines.map((line, index) => <li key={index}>{line}</li>)}</ul> : null}
  </div>;
}

function useCloseOnEscape(active, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);
}

export function SkillsSandbox() {
  const [skills, setSkills] = useState(null);
  const [fromApi, setFromApi] = useState(true);
  const [selected, setSelected] = useState(null);
  const [slots, setSlots] = useState(() => Array.from({ length: SLOT_COUNT }, () => null));

  useEffect(() => {
    let alive = true;
    fetch(`${BOT_API_BASE}/skills?tag=all`)
      .then((res) => res.json())
      .then((data) => {
        if (!alive) return;
        const list = pickVariety(Array.isArray(data) ? data : Object.values(data || {}));
        if (list.length) { setSkills(list); setFromApi(true); } else { setSkills(FALLBACK_SKILLS); setFromApi(false); }
      })
      .catch(() => { if (alive) { setSkills(FALLBACK_SKILLS); setFromApi(false); } });
    return () => { alive = false; };
  }, []);

  useCloseOnEscape(Boolean(selected), () => setSelected(null));
  const filled = slots.filter(Boolean).length;
  const equip = (index) => {
    setSlots((current) => current.map((slot, slotIndex) => (slotIndex === index ? selected : slot && slot.id === selected.id ? null : slot)));
    setSelected(null);
  };

  return <div className="training-lab tf-sb">
    <div className="tf-sb-goals" aria-live="polite">
      <span className={filled === SLOT_COUNT ? "is-done" : ""}>{filled === SLOT_COUNT ? "✓" : "○"} ติดตั้งสกิลครบ {SLOT_COUNT} ช่อง ({filled}/{SLOT_COUNT})</span>
    </div>
    <p className="training-muted-line">คลิกการ์ดสกิลเพื่อเปิดหน้าต่างเลือกช่อง เหมือนหน้า Skills จริง</p>
    <div className="skills-grid tf-sb-grid">
      {skills === null && <p className="training-muted-line">กำลังโหลดรายการสกิล…</p>}
      {skills?.map((skill) => <RealSkillCard key={skill.id} skill={skill} triggerText={String(skill.trigger ?? "-")} effects={effectLines(skill)} target={skill.target ? String(skill.target) : null}
        selected={slots.some((slot) => slot?.id === skill.id)} badge={slots.some((slot) => slot?.id === skill.id) ? "ติดตั้งอยู่" : null} onClick={() => setSelected(skill)} />)}
    </div>
    {!fromApi && <p className="training-muted-line">โหลดรายการสกิลจริงไม่ได้ จึงใช้สกิลตัวอย่างแทน</p>}

    <section className="skill-loadout-card tf-sb-loadout">
      <div className="title-banner"><h2><Star className="skill-loadout-title-icon" aria-hidden="true" /> ชุดสกิล</h2></div>
      <div className="skill-loadout-list">
        {slots.map((skill, index) => <div className="skill-loadout-item" key={index}>
          <span className="skill-loadout-slot">{index + 1}</span>
          {skill ? <>
            <div className="skill-icon-box">{getSkillIcon(skill.icon)}</div>
            <span className="skill-loadout-name">{skill.name}</span>
            <span className="skill-loadout-cd">{skill.cost ?? 0}</span>
            <button type="button" className="tf-sb-remove" aria-label={`ถอดสกิลช่อง ${index + 1}`} onClick={() => setSlots((current) => current.map((slot, slotIndex) => (slotIndex === index ? null : slot)))}>ถอด</button>
          </> : <span className="skill-loadout-empty">ยังไม่ได้ติดตั้งสกิล</span>}
        </div>)}
      </div>
    </section>

    {selected && <div className="skill-equip-backdrop" onClick={() => setSelected(null)}>
      <div className="skill-equip-modal" role="dialog" aria-modal="true" aria-label={selected.name} onClick={(event) => event.stopPropagation()}>
        <Button variant="danger" size="sm" className="skill-equip-close" onClick={() => setSelected(null)}>×</Button>
        <div className="skill-equip-title"><span>{selected.id}</span><h3>{selected.name}</h3></div>
        <p className="skill-equip-desc">เลือกช่องที่ต้องการติดตั้งสกิลนี้</p>
        <SkillDetail skill={selected} className="skill-equip-selected-detail" />
        <div className="skill-equip-buttons">
          {slots.map((current, index) => <div className="skill-equip-slot-option" key={index}>
            <div className="skill-equip-slot-summary">
              <strong>Slot {index + 1}</strong>
              <div className="skill-equip-slot-skill">
                {current ? <div className="skill-icon-box">{getSkillIcon(current.icon)}</div> : null}
                <span>{current ? current.name : "ช่องว่าง"}</span>
              </div>
            </div>
            <Button type="button" className="skill-equip-slot-button" onClick={() => equip(index)}>ใส่ในช่อง {index + 1}</Button>
          </div>)}
        </div>
      </div>
    </div>}
    <p className="training-muted-line">โหมดฝึก ไม่มีอะไรถูกบันทึกลงโปรไฟล์ของคุณ ของจริงทำที่หน้า Skills บนเว็บ</p>
  </div>;
}

/* ---------------- Zone (Profile page panel + edit modal) ---------------- */

const ZONE_ROWS = [
  ["flat", "เพิ่มแต้มผลรวม"],
  ["add_dkh", "เพิ่มจำนวนลูกเต๋า d/kh"],
  ["cap_floor", "เพิ่มค่าทอยลูกเต๋าขั้นต่ำและสูงสุด"],
  ["self_heal_stamina", "ฟื้นฟู Stamina (+10% ต่อระดับ)"],
  ["modify_current_speed", "เพิ่มอัตราเร่ง"],
  ["race_speed", "เพิ่มเพดานความเร็วสูงสุด (+2 ต่อ Zone pt)"],
  ["reduce_block_penalty", "ลดโทษ Blocked (10% ต่อระดับ สำหรับ Run ถัดไป)"],
];
const EMPTY_BUILD = Object.fromEntries(ZONE_ROWS.map(([key]) => [key, 0]));
const ZV = rules.zoneValue;

function zoneSummaryLines(build) {
  const lines = [];
  if (build.flat) lines.push(`เพิ่มผลรวม +${build.flat * ZV.flat}`);
  if (build.add_dkh) lines.push(`เพิ่มจำนวนลูกเต๋า d/kh +${build.add_dkh * ZV.add_dkh}`);
  if (build.cap_floor) lines.push(`เพิ่มแต้มขั้นต่ำและสูงสุด +${build.cap_floor * ZV.cap_floor}`);
  if (build.self_heal_stamina) lines.push(`ฟื้นฟู stamina ตัวเอง +${build.self_heal_stamina * ZV.self_heal_stamina}%`);
  if (build.modify_current_speed) lines.push(`เพิ่มอัตราเร่ง ${build.modify_current_speed * ZV.modify_current_speed} ระดับ`);
  if (build.race_speed) lines.push(`เพิ่มเพดานความเร็วสูงสุด +${build.race_speed * ZV.race_speed}`);
  if (build.reduce_block_penalty) lines.push(`ลดโทษ Blocked ${build.reduce_block_penalty * ZV.reduce_block_penalty}% สำหรับ Run ถัดไป`);
  return lines.length ? lines : ["ยังไม่ได้ตั้งค่าโซน"];
}

function ZoneEditDialog({ zone, onClose, onSaved }) {
  const [name, setName] = useState(zone.name);
  const [imageUrl, setImageUrl] = useState(zone.imageUrl);
  const [draft, setDraft] = useState(zone.build);
  const [error, setError] = useState("");
  const used = Object.values(draft).reduce((sum, value) => sum + value, 0);
  const remaining = rules.zonePoints - used;
  useCloseOnEscape(true, onClose);

  const change = (key, amount) => setDraft((current) => {
    if (amount > 0 && (remaining < 1 || current[key] >= rules.zoneMaxPerField)) return current;
    return { ...current, [key]: Math.max(0, current[key] + amount) };
  });
  const save = () => {
    const cleanUrl = imageUrl.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) { setError("กรุณาใส่ URL รูปที่ขึ้นต้นด้วย http:// หรือ https://"); return; }
    onSaved({ name: name.trim() || "ชื่อ Zone", imageUrl: cleanUrl, build: draft });
  };

  return <Dialog className="profile-modal zone-modal" backdropClassName="modal-backdrop tf-over-lesson" title="จัดการโซน" description="ตั้งชื่อ รูป และกระจายแต้ม Zone ตามที่ต้องการ" onClose={onClose}>
    <div className="edit-points-badge" aria-live="polite">
      <span className="edit-points-text"><small>Zone pt คงเหลือ</small><strong>{remaining}</strong></span>
      <span className="edit-points-total">/ {rules.zonePoints}</span>
    </div>
    <div className="profile-modal-body zone-modal-body">
      <section className="zone-modal-visual" aria-label="ภาพและชื่อโซน">
        <div className="zone-modal-image">{imageUrl ? <img src={imageUrl} alt="" /> : <div className="zone-image-placeholder">รูปโซน</div>}</div>
        <label className="zone-modal-field"><span>ลิงก์รูปภาพ (URL)</span><input value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://..." inputMode="url" /></label>
        <label className="zone-modal-field"><span>ชื่อโซน</span><input value={name} onChange={(event) => setName(event.target.value)} maxLength={32} /></label>
        {error && <p className="tf-sb-error" role="alert">{error}</p>}
      </section>
      <section className="zone-modal-effects" aria-label="ปรับผลของโซน">
        {ZONE_ROWS.map(([key, label]) => <div className="zone-effect-row" key={key}>
          <div className="zone-effect-label">{label}</div>
          <div className="zone-effect-pips" aria-hidden="true">{Array.from({ length: rules.zoneMaxPerField }, (_, index) => <i key={index} className={index < draft[key] ? "is-on" : ""} />)}</div>
          <div className="zone-effect-controls">
            <button type="button" className="zone-step-btn" aria-label={`ลด ${label}`} onClick={() => change(key, -1)} disabled={draft[key] <= 0}><Minus size={16} /></button>
            <output className="zone-effect-value">{draft[key]}</output>
            <button type="button" className="zone-step-btn" aria-label={`เพิ่ม ${label}`} onClick={() => change(key, 1)} disabled={remaining < 1 || draft[key] >= rules.zoneMaxPerField}><Plus size={16} /></button>
          </div>
        </div>)}
      </section>
    </div>
    <footer className="profile-modal-footer">
      <button type="button" className="profile-modal-btn is-ghost" onClick={() => setDraft(EMPTY_BUILD)}><RotateCcw size={15} /> รีเซ็ต</button>
      <span className="profile-modal-spacer" />
      <button type="button" className="profile-modal-btn is-secondary" onClick={onClose}>ยกเลิก</button>
      <button type="button" className="profile-modal-btn" onClick={save}>บันทึก</button>
    </footer>
  </Dialog>;
}

export function ZoneSandbox() {
  const [zone, setZone] = useState({ name: "ชื่อ Zone", imageUrl: "", build: EMPTY_BUILD });
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const used = Object.values(zone.build).reduce((sum, value) => sum + value, 0);

  return <div className="training-lab tf-sb">
    <div className="tf-sb-goals" aria-live="polite">
      <span className={saved && used === rules.zonePoints ? "is-done" : ""}>{saved && used === rules.zonePoints ? "✓" : "○"} ใช้ Zone pt ครบ {rules.zonePoints} แต้มและบันทึก ({used}/{rules.zonePoints})</span>
    </div>
    <p className="training-muted-line">กดไอคอนแก้ไขที่มุมการ์ดเพื่อเปิดหน้าต่างจัดการโซน เหมือนหน้า Profile จริง</p>
    <section className="sheet-card tf-sb-zone-card">
      <div className="title-banner"><h2>โซน</h2></div>
      <div className="padding-content">
        <button type="button" className="zone-edit-btn" onClick={() => setOpen(true)}><img src={editIcon} alt="แก้ไขโซน" /></button>
        <div className="zone-image-frame"><img src={zone.imageUrl || profileZoneImage} alt={zone.name} className="zone-main-image" /></div>
        <div className="zone-name-row"><h3>{zone.name}</h3></div>
        <div className="zone-divider" />
        <div className="zone-summary" aria-live="polite">{zoneSummaryLines(zone.build).map((line) => <div key={line}>{line}</div>)}</div>
      </div>
    </section>
    {open && <ZoneEditDialog zone={zone} onClose={() => setOpen(false)} onSaved={(next) => { setZone(next); setSaved(true); setOpen(false); }} />}
    <p className="training-muted-line">โหมดฝึก ไม่มีอะไรถูกบันทึกลงโปรไฟล์ของคุณ ของจริงทำที่หน้า Profile บนเว็บ</p>
  </div>;
}
