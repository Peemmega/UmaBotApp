import { useMemo, useState } from "react";
import { Dialog } from "./ui";
import plusIcon from "../assets/icons/add.webp";
import minusIcon from "../assets/icons/reduce.webp";

import { playSound } from "../utils/soundManager";
import { BOT_API_BASE } from "../api/playerApi";
import { APP_BASE_URL } from "../api/appConfig";
import { useGameConfig } from "../api/useGameConfig";

import { statMeta } from "../data/statMeta";
import StatOverview from "./StatOverview";

export default function EditStatsModal({ userId, player, onClose, onSaved, freeStats = false }) {
  const { config, error: configError } = useGameConfig();
  const maxStat = config?.max_core_stat;
  const [draftStats, setDraftStats] = useState({
    speed: player?.speed ?? 0,
    stamina: player?.stamina ?? 0,
    power: player?.power ?? 0,
    gut: player?.gut ?? 0,
    wit: player?.wit ?? 0,
  });

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const totalPool = useMemo(() => {
    return (
      (player?.speed ?? 0) +
      (player?.stamina ?? 0) +
      (player?.power ?? 0) +
      (player?.gut ?? 0) +
      (player?.wit ?? 0) +
      (player?.stats_point ?? 0)
    );
  }, [player]);

  const usedPoints = useMemo(() => {
    return (
      (draftStats.speed ?? 0) +
      (draftStats.stamina ?? 0) +
      (draftStats.power ?? 0) +
      (draftStats.gut ?? 0) +
      (draftStats.wit ?? 0)
    );
  }, [draftStats]);

  const draftPoints = totalPool - usedPoints;

  const increaseStat = (key) => {
    if (!maxStat || (!freeStats && draftPoints <= 0) || (draftStats[key] ?? 0) >= maxStat) return;

    setDraftStats((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1,
    }));
  };

  const decreaseStat = (key) => {
    if ((draftStats[key] ?? 0) <= 1) return;

    setDraftStats((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) - 1,
    }));
  };

  const resetDraft = () => {
  setDraftStats({
    speed: 1,
    stamina: 1,
    power: 1,
    gut: 1,
    wit: 1,
  });

  setMessage("");
};

  const saveStats = async () => {
    try {
      setSaving(true);
      setMessage("");

      const res = await fetch(freeStats ? `${APP_BASE_URL}/api/profile/stats` : `${BOT_API_BASE}/player/stats/update`, {
        method: "POST",
        ...(freeStats ? { credentials: "include" } : {}),
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(freeStats ? draftStats : {
          user_id: userId,
          speed: draftStats.speed,
          stamina: draftStats.stamina,
          power: draftStats.power,
          gut: draftStats.gut,
          wit: draftStats.wit,
          stats_point: draftPoints,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.detail || data?.message || "Save failed");
      }

      setMessage("บันทึกสำเร็จ");

      onSaved?.(freeStats ? data.player : { ...draftStats, stats_point: draftPoints });
    } catch (err) {
      console.error(err);
      setMessage(`บันทึกไม่สำเร็จ: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog className="stats-modal stats-modal-wide" backdropClassName="modal-backdrop" title="ปรับค่าสถานะ" description={freeStats ? "ปรับค่าสถานะ Trainer โดยไม่ใช้ Stats Points" : "จัดสรร Stats Points ให้พร้อมสำหรับการฝึกและการแข่งขัน"} closeDisabled={saving} onClose={onClose}>
        <div className="edit-stats-preview"><StatOverview values={draftStats} /></div>

        <div className="edit-stats-list">
          {statMeta.map(({ key, label, icon, soft, effects }) => {
            const value = draftStats[key] ?? 1;

            return (
              <div className="edit-stat-row" key={key} data-stat={key}>
                <span className="stat-overview-icon" style={{ background: soft }}><img src={icon} alt="" /></span>
                <div className="edit-stat-label">{label}</div>
                <ul className="edit-stat-effects">{effects(value, config).map((line) => <li key={line}>{line}</li>)}</ul>

                <div className="edit-stat-controls">
                  <button
                    className={`stat-adjust-btn ${value <= 1 ? "disabled" : ""}`}
                    onClick={() => {
                        playSound("close"); 
                        decreaseStat(key)
                      }}
                    disabled={value <= 1 || saving}
                  >
                    <img src={minusIcon} alt="minus" />
                  </button>

                  <div className="stat-value">{value}</div>

                  <button
                    className="stat-adjust-btn plus"
                    onClick={() => 
                      {
                        playSound("click"); 
                        increaseStat(key)
                      }}
                    disabled={!maxStat || (!freeStats && draftPoints <= 0) || value >= maxStat || saving}
                  >
                    <img src={plusIcon} alt="plus" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {!freeStats && <div className="edit-stats-points-box">
          <div className="edit-stats-points-label">Stats Points คงเหลือ</div>
          <div className="edit-stats-points-value">{draftPoints}</div>
          <div className="edit-stats-points-sub">
            แต้มรวมทั้งหมด {totalPool}
          </div>
        </div>}

       

        <div className="edit-stats-actions">
          <button className="white-btn" onClick={() => {
              playSound("close"); 
              resetDraft()
            }}
            disabled={saving}>
            รีเซ็ต
          </button>
          <button className="green-btn" onClick={() => {
              playSound("click"); 
              saveStats()
            }} disabled={saving || !config}>
            {saving ? "Saving..." : "บันทึก"}
          </button>
        </div>

        {configError ? <div className="save-message" role="alert">{configError}</div> : null}
        {message ? <div className="save-message">{message}</div> : null}
    </Dialog>
  );
}
