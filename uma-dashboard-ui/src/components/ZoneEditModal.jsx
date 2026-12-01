import React, { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { playSound } from "../utils/soundManager";
import { BOT_API_BASE } from "../api/playerApi";
import Toast from "./Toast";

import plusIcon from "../assets/icons/add.webp";
import minusIcon from "../assets/icons/reduce.webp";
import resetIcon from "../assets/icons/reset.webp";
import editIcon from "../assets/icons/change_icon.webp";

const ZONE_FIELDS = [
  ["flat", "เพิ่มแต้มผลรวม"],
  ["add_dkh", "เพิ่มจำนวนลูกเต๋า d/kh"],
  ["cap_floor", "เพิ่มค่าทอยลูกเต๋าขั้นต่ำและสูงสุด"],
  ["self_heal_stamina", "ฟื้นฟู Stamina (+10% ต่อระดับ)"],
  ["modify_current_speed", "เพิ่มอัตราเร่ง"],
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
  const [closing, setClosing] = useState(false);
  const [zoneName, setZoneName] = useState(zone?.name || "ชื่อ Zone");
  const [imageUrl, setImageUrl] = useState(zone?.image_url || "");
  const [editingName, setEditingName] = useState(false);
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
    playSound("close");
    setClosing(true);
    setTimeout(onClose, 180);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setImageUrl(localUrl);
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

  return createPortal(
    <>
    <div className={`zone-edit-backdrop ${closing ? "closing" : ""}`} onClick={closeModal}>
      <div className={`zone-edit-modal ${closing ? "closing" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className="title-banner">
          <h2>จัดการโซน</h2>
        </div>

        <div className="zone-edit-body">
          <div className="zone-edit-image-frame">
            {imageUrl ? (
              <img src={imageUrl} className="zone-edit-main-image" />
            ) : (
              <div className="zone-image-placeholder">รูปโซน</div>
            )}
          </div>

          <input
            className="zone-image-url-input"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="วาง Image URL เช่น https://..."
          />

          <div className="zone-edit-name-wrap">
            {editingName ? (
              <input
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                className="zone-edit-name-input"
                maxLength={32}
                autoFocus
              />
            ) : (
              <div className="zone-edit-name-display">{zoneName}</div>
            )}

            <button
              className="zone-name-edit-small"
              onClick={() => {
                playSound("click");
                setEditingName((prev) => !prev);
              }}
            >
              <img src={editIcon} alt="edit name" />
            </button>
          </div>

          <div className="zone-divider" />

          <div className="zone-point-line">
            <span>Zone pt คงเหลือ</span>
            <strong>{remaining}</strong>
          </div>

          <div className="zone-edit-list">
            {ZONE_FIELDS.map(([key, label]) => (
              <div className="zone-edit-row" key={key}>
                <div className="zone-edit-label">{label}</div>

                <button
                  className="zone-adjust-btn"
                  onClick={() => changeValue(key, -1)}
                  disabled={(draft[key] ?? 0) <= 0 || saving}
                >
                  <img src={minusIcon} />
                </button>

                <div className="zone-edit-value">{draft[key] ?? 0}</div>

                <button
                  className="zone-adjust-btn plus"
                  onClick={() => changeValue(key, 1)}
                  disabled={remaining < 1 || (draft[key] ?? 0) >= MAX_PER_FIELD || saving}
                >
                  <img src={plusIcon} />
                </button>
              </div>
            ))}
          </div>

          <div className="zone-edit-actions">
            <button className="zone-cancel-btn" onClick={closeModal}>
              ยกเลิก
            </button>

            <button className="zone-save-btn" onClick={saveZone} disabled={saving}>
              {saving ? "กำลังบันทึก..." : "บันทึก"}
            </button>

            <button className="zone-reset-btn" onClick={resetDraft}>
              <img src={resetIcon} />
            </button>
          </div>
        </div>
      </div>
    </div>
    {toast && <Toast message={toast.message} type={toast.type} onClose={closeToast} />}
    </>,
    document.body
  );
}
