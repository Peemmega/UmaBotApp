import React, { useState } from "react";
import ZoneEditModal from "./ZoneEditModal";
import editIcon from "../assets/icons/change_icon.webp";
import { playSound } from "../utils/soundManager";
import profileZoneImage from "../assets/bg/Profile_Zone.webp";
import { zoneSummaryLines } from "../utils/zoneEffects";

export default function ZonePanel({ userId, player, onSaved, readOnly = false }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const zone = player?.zone || {};

  const getZoneEffectLines = (build = {}) => zoneSummaryLines({
    ...build,
    cap_floor: (build.cap_floor ?? 0) + (build.floor ?? 0) + (build.cap ?? 0),
  });
  return (
    <section className="sheet-card">
      <div className="title-banner">
        <h2>โซน</h2>
      </div>

      <div className="padding-content">
        {!readOnly && <button
          className="zone-edit-btn"
          onClick={() => {
            playSound("open");
            setIsEditOpen(true);
          }}
        >
          <img src={editIcon} alt="แก้ไขโซน" />
        </button>}

        <div className="zone-image-frame">
          {zone.image_url ? (
            <img src={zone.image_url} alt={zone.name || "ภาพโซน"} className="zone-main-image" />
          ) : (
            <img src={profileZoneImage} alt="สนามแข่งประจำสถาบัน" className="zone-main-image" />
          )}
        </div>

        <div className="zone-name-row">
          <h3>{zone.name || "ชื่อ Zone"}</h3>
        </div>

        <div className="zone-divider" />

        <div className="zone-summary">
          {getZoneEffectLines(zone?.build).map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
      </div>

      {!readOnly && isEditOpen && (
        <ZoneEditModal
          userId={userId}
          player={player}
          zone={zone}
          onClose={() => setIsEditOpen(false)}
          onSaved={(updatedZone) => {
            onSaved?.(updatedZone);
            setIsEditOpen(false);
          }}
        />
      )}
    </section>
  );
}
