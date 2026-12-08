import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Music2, Volume2, VolumeX } from "lucide-react";
import { getAudioSettings, subscribeAudioSettings, updateAudioSettings } from "../utils/audioSettings";
import { MAIN_TRACK } from "../utils/musicManager";
import { playSound } from "../utils/soundManager";
import "../styles/audioControl.css";

function VolumeRow({ icon: Icon, label, enabled, volume, onToggle, onVolume, onCommit, detail }) {
  const id = useId();
  const percent = Math.round(volume * 100);
  return <div className={`audio-row${enabled ? "" : " is-muted"}`}>
    <button type="button" className="audio-row-toggle" role="switch" aria-checked={enabled} aria-label={`${enabled ? "ปิด" : "เปิด"}${label}`} onClick={onToggle}>
      {enabled ? <Icon size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
    </button>
    <div className="audio-row-main">
      <div className="audio-row-top"><label htmlFor={id}>{label}</label><b>{enabled ? `${percent}%` : "ปิดอยู่"}</b></div>
      <input id={id} type="range" min={0} max={100} step={1} value={percent} disabled={!enabled} aria-valuetext={`${percent} เปอร์เซ็นต์`}
        style={{ "--audio-fill": `${percent}%` }}
        onChange={(event) => onVolume(Number(event.target.value) / 100)} onPointerUp={onCommit} onKeyUp={onCommit} />
      {detail && <small>{detail}</small>}
    </div>
  </div>;
}

export default function AudioControl() {
  const settings = useSyncExternalStore(subscribeAudioSettings, getAudioSettings, getAudioSettings);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const allMuted = !settings.musicEnabled && !settings.sfxEnabled;

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return <div className="audio-control" ref={rootRef}>
    <button type="button" className="audio-btn" aria-label="ตั้งค่าเสียง" title="เสียง" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      {allMuted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
    </button>
    {open && <div className="audio-panel" role="dialog" aria-label="ตั้งค่าเสียง">
      <h3>เสียง</h3>
      <VolumeRow icon={Music2} label="เพลงประกอบ" enabled={settings.musicEnabled} volume={settings.musicVolume}
        detail={settings.musicEnabled ? `กำลังเล่น: ${MAIN_TRACK.title}` : `เพลง: ${MAIN_TRACK.title} (หยุดอยู่)`}
        onToggle={() => updateAudioSettings({ musicEnabled: !settings.musicEnabled })}
        onVolume={(value) => updateAudioSettings({ musicVolume: value })} />
      <VolumeRow icon={Volume2} label="เสียงเอฟเฟกต์" enabled={settings.sfxEnabled} volume={settings.sfxVolume}
        detail="เสียงคลิกและเมนู"
        onToggle={() => { updateAudioSettings({ sfxEnabled: !settings.sfxEnabled }); if (!settings.sfxEnabled) setTimeout(() => playSound("click"), 0); }}
        onVolume={(value) => updateAudioSettings({ sfxVolume: value })}
        onCommit={() => playSound("click")} />
    </div>}
  </div>;
}
