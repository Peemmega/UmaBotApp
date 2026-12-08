/* Zone effect wording shared by the real Zone modal, the Profile panel and the training sandbox.
   Values per level come from the bot (rules.zoneValue). */
import rules from "../data/systemGuideRules.json";

const ZV = rules.zoneValue;

export const ZONE_EFFECT_FIELDS = [
  ["flat", "เพิ่มแต้มผลรวม"],
  ["add_dkh", "เพิ่มจำนวนลูกเต๋า d/kh"],
  ["cap_floor", "เพิ่มค่าทอยลูกเต๋าขั้นต่ำและสูงสุด"],
  ["self_heal_stamina", "ฟื้นฟู Stamina"],
  ["modify_current_speed", "เร่งความเร็วปัจจุบัน"],
  ["race_speed", "เพิ่มเพดานความเร็วสูงสุด"],
  ["reduce_block_penalty", "ลดโทษ Blocked"],
];

/* What the given number of levels does, e.g. "+40" or "เร่งความเร็วปัจจุบัน 2 ครั้ง". */
export function zoneResultText(key, level) {
  const total = (ZV[key] ?? 0) * level;
  switch (key) {
    case "flat": return `เพิ่มแต้มผลรวม +${total}`;
    case "add_dkh": return `เพิ่มจำนวนลูกเต๋า d/kh +${total}`;
    case "cap_floor": return `เพิ่มค่าทอยขั้นต่ำและสูงสุด +${total}`;
    case "self_heal_stamina": return `ฟื้นฟู Stamina +${total}%`;
    case "modify_current_speed": return `เร่งความเร็วปัจจุบัน ${total} ครั้ง`;
    case "race_speed": return `เพิ่มเพดานความเร็วสูงสุด +${total}`;
    case "reduce_block_penalty": return `ลดโทษ Blocked ${total}% สำหรับ Run ถัดไป`;
    default: return "";
  }
}

export function zoneSummaryLines(build = {}) {
  const lines = ZONE_EFFECT_FIELDS
    .filter(([key]) => (build[key] ?? 0) > 0)
    .map(([key]) => zoneResultText(key, build[key]));
  return lines.length ? lines : ["ยังไม่ได้ตั้งค่าโซน"];
}
