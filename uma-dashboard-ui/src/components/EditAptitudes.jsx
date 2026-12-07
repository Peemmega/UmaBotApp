import { useState } from "react";
import { Dialog } from "./ui";
import { aptitudeRows } from "../data/dashboardConfig";
import { APP_BASE_URL } from "../api/appConfig";
import { useGameConfig } from "../api/useGameConfig";
import { playSound } from "../utils/soundManager";

const ranks = ["G", "F", "E", "D", "C", "B", "A", "S"];

export default function EditAptitudes({ player, onCancel, onSaved }) {
  const { config, error: configError } = useGameConfig();
  const maxLevel = config?.max_aptitude_level || 0;
  const [values, setValues] = useState(() => Object.fromEntries(
    aptitudeRows.flatMap((row) => row.items.map(({ key }) => [key, Math.min(8, Math.max(1, Number(player?.[key]) || 1))]))
  ));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`${APP_BASE_URL}/api/profile/aptitudes`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "บันทึกไม่สำเร็จ");
      playSound("save");
      onSaved(data.player);
    } catch (err) {
      setError(err.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  }

  const description = config
    ? `เลือกระดับความถนัดตั้งแต่ G ถึง ${ranks[maxLevel - 1]}`
    : configError ? "ไม่สามารถปรับความถนัดได้" : "กำลังโหลดขีดจำกัดความถนัด…";

  return (
    <Dialog className="profile-modal aptitude-modal" backdropClassName="modal-backdrop" title="ปรับค่าความถนัด" description={description} closeDisabled={saving} onClose={onCancel}>
      <form className="profile-modal-form" onSubmit={save}>
        <div className="profile-modal-body apt-modal-body">
          {configError && <p className="profile-modal-error" role="alert">{configError}</p>}
          {aptitudeRows.map((row) => (
            <fieldset key={row.title} className="apt-modal-group" disabled={saving || !config}>
              <legend>{row.title}</legend>
              <div className="apt-modal-items">
                {row.items.map((item) => (
                  <div className="apt-modal-item" key={item.key} role="radiogroup" aria-label={item.label}>
                    <span className="apt-modal-name">{item.label}<b>{ranks[values[item.key] - 1]}</b></span>
                    <div className="apt-rank-pills">
                      {ranks.map((rank, index) => {
                        const level = index + 1;
                        const isOriginal = level === Number(player?.[item.key]);
                        const allowed = level <= maxLevel || isOriginal;
                        return (
                          <button
                            key={rank}
                            type="button"
                            role="radio"
                            aria-checked={values[item.key] === level}
                            className={`apt-rank-pill${values[item.key] === level ? " is-selected" : ""}`}
                            disabled={!allowed}
                            title={level > maxLevel ? "ค่าเดิม (เกินขีดจำกัด)" : undefined}
                            onClick={() => { playSound("click"); setValues((current) => ({ ...current, [item.key]: level })); }}
                          >{rank}</button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        {error && <p className="profile-modal-error" role="alert">{error}</p>}
        <footer className="profile-modal-footer">
          <button type="button" className="profile-modal-btn is-secondary" disabled={saving} onClick={onCancel}>ยกเลิก</button>
          <button type="submit" className="profile-modal-btn" disabled={saving || !config}>{saving ? "กำลังบันทึก…" : "บันทึก Aptitude"}</button>
        </footer>
      </form>
    </Dialog>
  );
}
