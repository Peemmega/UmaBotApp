import { useEffect, useState } from "react";
import { APP_BASE_URL } from "../api/appConfig";
import { BOT_API_BASE } from "../api/playerApi";
import "../styles/profileTitles.css";

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Title API failed: ${response.status}`);
  return data;
}

export default function ProfileTitles({ userId }) {
  const [state, setState] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setState(null);
    setMessage("");
    fetch(`${BOT_API_BASE}/player/${userId}/titles`)
      .then(readJson)
      .then((data) => { if (!cancelled) setState(data); })
      .catch((error) => { if (!cancelled) setMessage(error.message); });
    return () => { cancelled = true; };
  }, [userId]);

  async function equip(titleId) {
    setSaving(true);
    setMessage("");
    try {
      const data = await readJson(await fetch(`${APP_BASE_URL}/api/titles/active`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title_id: titleId }),
      }));
      setState(data);
      setMessage(data.discord_synced ? "เปลี่ยน title และยศใน Discord แล้ว" : `บันทึกแล้ว แต่ยศใน Discord ยังไม่เปลี่ยน: ${data.warning}`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const options = state ? [...state.titles, { id: null, name: "ไม่ใส่ title" }] : [];

  return (
    <section className="profile-titles" aria-label="Title">
      {!state && !message && <p>กำลังโหลด...</p>}
      {state && state.titles.length === 0 && <p>ยังไม่มี title</p>}
      {state && state.titles.length > 0 && (
        <div className="profile-titles-list">
          {options.map((title) => {
            const active = state.active_title_id === title.id;
            return (
              <button
                key={title.id ?? "none"}
                type="button"
                className={`profile-title-option${active ? " is-active" : ""}`}
                style={title.color ? { "--title-color": title.color } : undefined}
                aria-pressed={active}
                disabled={saving || active}
                onClick={() => equip(title.id)}
              >
                <span>{title.name}</span>
                {active && <small>ใช้อยู่</small>}
              </button>
            );
          })}
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
