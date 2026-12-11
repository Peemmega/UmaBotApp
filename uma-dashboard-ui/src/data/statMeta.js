import speedIcon from "../assets/icons/Speed.webp";
import staminaIcon from "../assets/icons/Stamina.webp";
import powerIcon from "../assets/icons/Power.webp";
import gutIcon from "../assets/icons/Gut.webp";
import witIcon from "../assets/icons/Wit.webp";

const fmt = (n) => Number.isInteger(n) ? String(n) : n.toFixed(1);

// Order = pentagon vertices, clockwise from the top.
export const statMeta = [
  { key: "speed", label: "Speed", icon: speedIcon, color: "#1ea7fd", soft: "#daf4ff",
    effects: (v) => [
      `เพิ่มคะแนนเมื่อทอย +${fmt(2 * v)}`,
      `เพิ่มความเร็วเริ่มต้น +${fmt(0.5 * v)}`,
      `เพิ่มเพดานความเร็ว +${fmt(v)}`,
    ] },
  { key: "stamina", label: "Stamina", icon: staminaIcon, color: "#ff4a0a", soft: "#ffe3e4",
    effects: (v) => [`พลังเริ่มต้น ${800 + 100 * v}`, `เพิ่มคะแนนเมื่อทอย +${fmt(v)}`] },
  { key: "power", label: "Power", icon: powerIcon, color: "#ffc72c", soft: "#fff0cf",
    effects: (v) => [
      `เพิ่มคะแนนเมื่อทอย +${fmt(v)} (บนเนินขึ้น +${fmt(3 * v)})`,
      `ลดโทษ Blocked −${fmt(v)}%`,
      // 0.6 + (0.1 × Power × 2)
      `ความเร่งต่อครั้ง +${Number((0.6 + 0.1 * v * 2).toFixed(2))}`,
    ] },
  { key: "gut", label: "Guts", icon: gutIcon, color: "#ec407a", soft: "#ffe1eb",
    effects: (v, config) => {
      const base = config?.stamina_penalty_base_percent;
      const reduction = config?.stamina_penalty_guts_reduction;
      const fatigue = Number.isFinite(base) && Number.isFinite(reduction) && reduction > 0
        ? [`Fatigue ลดคะแนนรวมในเทิร์น เหลือ ${fmt(Math.max(0, base - reduction * v))}%`] : [];
      return [
        `Phase 3–4 เพิ่มคะแนนเมื่อทอย +${fmt(v)}`,
        `ถูกบังชน +${fmt(3 * v)} ต่อคู่แข่ง (สูงสุด 2 คน = +${fmt(6 * v)})`,
        `เทิร์นถัดไปคงโบนัสครึ่งหนึ่ง (ขั้นต่ำ +${fmt(v)})`,
        `In Pack Phase 3–4 Stamina ที่ต้องใช้ลดลง −${fmt(2 * v)}%`,
        ...fatigue,
      ];
    } },
  { key: "wit", label: "Wit", icon: witIcon, color: "#69e08c", soft: "#d9f7f1",
    effects: (v) => [`Mana เริ่มต้น ${100 + 10 * v}`, `ฟื้น Mana ต่อเทิร์น +${10 + 2 * v}`] },
];
