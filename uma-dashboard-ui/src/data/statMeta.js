import speedIcon from "../assets/icons/Speed.webp";
import staminaIcon from "../assets/icons/Stamina.webp";
import powerIcon from "../assets/icons/Power.webp";
import gutIcon from "../assets/icons/Gut.webp";
import witIcon from "../assets/icons/Wit.webp";

const fmt = (n) => Number.isInteger(n) ? String(n) : n.toFixed(1);

// Order = pentagon vertices, clockwise from the top.
export const statMeta = [
  { key: "speed", label: "Speed", icon: speedIcon, color: "#1ea7fd", soft: "#daf4ff",
    effects: (v) => [`เพิ่มคะแนนเมื่อทอย +${fmt(2 * v)}`, `เพิ่มความเร็วเริ่มต้น +${fmt(0.5 * v)}`] },
  { key: "stamina", label: "Stamina", icon: staminaIcon, color: "#ff4a0a", soft: "#ffe3e4",
    effects: (v) => [`พลังเริ่มต้น ${800 + 100 * v}`, `เพิ่มคะแนนเมื่อทอย +${fmt(v)}`] },
  { key: "power", label: "Power", icon: powerIcon, color: "#ffc72c", soft: "#fff0cf",
    effects: (v) => [`ลดโทษ Blocked −${fmt(v)}%`, "เพิ่มโบนัสทอยตาม Power (เนินขึ้น ×3)"] },
  { key: "gut", label: "Guts", icon: gutIcon, color: "#ec407a", soft: "#ffe1eb",
    effects: (v) => [`Phase 3–4 โบนัสทอย +${fmt(v)}`, `In Pack ลดต้นทุน Stamina −${fmt(2 * v)}%`] },
  { key: "wit", label: "Wit", icon: witIcon, color: "#69e08c", soft: "#d9f7f1",
    effects: (v) => [`Mana เริ่มต้น ${100 + 10 * v}`, `ฟื้น Mana ต่อเทิร์น +${10 + 2 * v}`] },
];
