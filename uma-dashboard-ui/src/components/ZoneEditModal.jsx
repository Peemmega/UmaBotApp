import React, { useCallback, useMemo, useState } from "react";
import { Dialog } from "./ui";
import { playSound } from "../utils/soundManager";
import { BOT_API_BASE } from "../api/playerApi";
import Toast from "./Toast";
import { zoneResultText } from "../utils/zoneEffects";

import { Minus, Plus, RotateCcw } from "lucide-react";

const ZONE_FIELDS = [
  ["flat", "เพิ่มแต้มผลรวม"],
  ["add_dkh", "เพิ่มจำนวนลูกเต๋า d/kh"],
  ["cap_floor", "เพิ่มค่าทอยลูกเต๋าขั้นต่ำและสูงสุด"],
  ["self_heal_stamina", "ฟื้นฟู Stamina (+10% ต่อระดับ)"],
  ["modify_current_speed", "เร่งความเร็วปัจจุบัน"],
  ["race_speed", "เพิ่มเพดานความเร็วสูงสุด (+2 ต่อ Zone pt)"],
  ["reduce_block_penalty", "ลดโทษ Blocked (10% ต่อระดับ สำหรับ Run ถัดไป)"],
];

const MAX_PER_FIELD = 3;

const normalizeBuild = (build = {}) => ({
  flat: build.flat ?? 0,
  add_dkh: build.add_dkh ?? 0,
  cap_floor: build.cap_floor ?? (build.floor ?? 0) + (build.cap ?? 0),
  self_heal_stamina: build.self_heal_stamina ?? 0,
  modify_current_speed: build.modify_current_speed ?? 0,
  race_speed: build.race_speed ?? 0,
  reduce_block_penalty: build.reduce_block_penalty ?? 0,
});

const friendlyZoneError = (err) => {
  const detail = String(err?.message || err);
  const limit = detail.match(/at most (\d+) times: (.+)$/);
  if (limit) {
    const names = limit[2]
      .split(",")
      .map((key) => ZONE_FIELDS.find(([field]) => field === key.trim())?.[1] || key.trim());
    return `เลือกได้ไม่เกิน ${limit[1]} ครั้งต่อรายการ: ${names.join(", ")}`;
  }
  return detail;
};

export default function ZoneEditModal({ userId, player, zone, onClose, onSaved }) {
  const [zoneName, setZoneName] = useState(zone?.name || "ชื่อ Zone");
  const [imageUrl, setImageUrl] = useState(zone?.image_url || "");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const closeToast = useCallback(() => setToast(null), []);

  const originalBuild = useMemo(() => normalizeBuild(zone?.build), [zone]);
  const [draft, setDraft] = useState(originalBuild);

  const usedPoints = useMemo(() => {
    return (
      draft.flat +
      draft.add_dkh +
      draft.cap_floor +
      draft.self_heal_stamina +
      draft.modify_current_speed +
      draft.race_speed +
      draft.reduce_block_penalty
    );
  }, [draft]);

  const originalUsedPoints = useMemo(() => {
    return (
      originalBuild.flat +
      originalBuild.add_dkh +
      originalBuild.cap_floor +
      originalBuild.self_heal_stamina +
      originalBuild.modify_current_speed +
      originalBuild.race_speed +
      originalBuild.reduce_block_penalty
    );
  }, [originalBuild]);

  const MAX_ZONE_POINT = 5;
  const remaining = MAX_ZONE_POINT - usedPoints;

  const closeModal = () => {
    if (saving) return;
    playSound("close");
    onClose();
  };

  const changeValue = (key, amount) => {
    const cost = 1;

    setDraft((prev) => {
      if (amount > 0 && remaining < cost) return prev;
      if (amount > 0 && (prev[key] ?? 0) >= MAX_PER_FIELD) return prev;

      return {
        ...prev,
        [key]: Math.max(0, (prev[key] ?? 0) + amount),
      };
    });
  };

  const resetDraft = () => {
    playSound("click");
    setDraft(normalizeBuild({}));
  };

  const saveZone = async () => {
    try {
      setSaving(true);
      playSound("click");

      const cleanImageUrl = imageUrl.trim();

      if (cleanImageUrl && !/^https?:\/\//i.test(cleanImageUrl)) {
        setToast({
          message: "กรุณาใส่ URL รูปที่ขึ้นต้นด้วย http:// หรือ https://",
          type: "error",
        });
        return;
      }

      const payload = {
        user_id: String(userId),
        name: zoneName.trim(),
        image_url: cleanImageUrl,
        build: draft,
      };

      const res = await fetch(`${BOT_API_BASE}/player/zone/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.detail || "Update zone failed");
      }

      playSound("save");

      onSaved?.(
        data.zone || {
          name: payload.name,
          image_url: payload.image_url,
          points: payload.points,
          build: payload.build,
        }
      );
    } catch (err) {
      console.error(err);
      setToast({ message: friendlyZoneError(err), type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog className="profile-modal zone-modal" backdropClassName="modal-backdrop" title="จัดการโซน" description="ตั้งชื่อ รูป และกระจายแต้ม Zone ให้เข้ากับสไตล์การวิ่ง" closeDisabled={saving} onClose={closeModal}>
        <div className="edit-points-badge" aria-live="polite">
          <span className="edit-points-text"><small>Zone pt คงเหลือ</small><strong>{remaining}</strong></span>
          <span className="edit-points-total">/ {MAX_ZONE_POINT}</span>
        </div>

        <div className="profile-modal-body zone-modal-body">
          <section className="zone-modal-visual" aria-label="ภาพและชื่อโซน">
            <div className="zone-modal-image">
              {imageUrl ? <img src={imageUrl} alt="" /> : <div className="zone-image-placeholder">รูปโซน</div>}
            </div>
            <label className="zone-modal-field">
              <span>ลิงก์รูปภาพ (URL)</span>
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." inputMode="url" />
            </label>
            <label className="zone-modal-field">
              <span>ชื่อโซน</span>
              <input value={zoneName} onChange={(e) => setZoneName(e.target.value)} maxLength={32} />
            </label>
          </section>

          <section className="zone-modal-effects" aria-label="ปรับผลของโซน">
            {ZONE_FIELDS.map(([key, label]) => {
              const value = draft[key] ?? 0;
              return (
                <div className="zone-effect-row" key={key}>
                  <div className="zone-effect-label">{label}<small className={`zone-effect-result${value > 0 ? " is-on" : ""}`}>{value > 0 ? zoneResultText(key, value) : "ยังไม่ได้เพิ่ม"}</small></div>
                  <div className="zone-effect-pips" aria-hidden="true">
                    {Array.from({ length: MAX_PER_FIELD }, (_, i) => <i key={i} className={i < value ? "is-on" : ""} />)}
                  </div>
                  <div className="zone-effect-controls">
                    <button type="button" className="zone-step-btn" aria-label={`ลด ${label}`} onClick={() => changeValue(key, -1)} disabled={value <= 0 || saving}><Minus size={16} /></button>
                    <output className="zone-effect-value">{value}</output>
                    <button type="button" className="zone-step-btn" aria-label={`เพิ่ม ${label}`} onClick={() => changeValue(key, 1)} disabled={remaining < 1 || value >= MAX_PER_FIELD || saving}><Plus size={16} /></button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>


        <footer className="profile-modal-footer">
          <button type="button" className="profile-modal-btn is-ghost" onClick={resetDraft} disabled={saving}><RotateCcw size={15} /> รีเซ็ต</button>
          <span className="profile-modal-spacer" />
          <button type="button" className="profile-modal-btn is-secondary" onClick={closeModal} disabled={saving}>ยกเลิก</button>
          <button type="button" className="profile-modal-btn" onClick={saveZone} disabled={saving}>{saving ? "กำลังบันทึก..." : "บันทึก"}</button>
        </footer>
      </Dialog>
      {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
    </>
  );
}
