/* Readable text for a skill's trigger and effects (used by the practice race and the skill lessons). */
const PATH_NAMES = { 1: "ทางตรง", 2: "ทางโค้ง", 3: "เนินขึ้น", 4: "เนินลง" };
const GROUP_NAMES = { front: "กลุ่มหน้า", middle: "กลุ่มกลาง", back: "กลุ่มท้าย" };
const title = (value) => String(value).charAt(0).toUpperCase() + String(value).slice(1).toLowerCase();
const has = (trigger, key) => trigger[key] !== undefined && trigger[key] !== null;

/* Same wording and order as the bot's describe_trigger (UmaDnDBot/utils/skill/skill_manager.py), which is what the Skills page shows. */
export function triggerText(trigger = {}) {
  const parts = [];
  const labels = [];
  ["style", "distance_type"].forEach((key) => {
    const value = trigger[key];
    if (value) (Array.isArray(value) ? value : [value]).forEach((item) => labels.push(title(item)));
  });
  if (has(trigger, "path_type")) parts.push(`เมื่ออยู่บน${PATH_NAMES[trigger.path_type] ?? "สนามพิเศษ"}`);
  if (has(trigger, "track")) parts.push(`เมื่ออยู่บนสนาม ${title(trigger.track)}`);
  if (has(trigger, "turn_min") && has(trigger, "turn_max")) {
    parts.push(trigger.turn_min === trigger.turn_max ? `ในเทิร์น ${trigger.turn_min}` : `ในช่วงเทิร์น ${trigger.turn_min}-${trigger.turn_max}`);
  }
  if (trigger.last_turn === true) parts.push("ในเทิร์นสุดท้าย");
  if (has(trigger, "phase_min") && has(trigger, "phase_max")) {
    parts.push(trigger.phase_min === trigger.phase_max ? `ใน Phase ${trigger.phase_min}` : `ในช่วง Phase ${trigger.phase_min}-${trigger.phase_max}`);
  }
  if (trigger.lastspurt === true) parts.push("ใน Phase 4");
  if (trigger.last_corner === true) parts.push("ในโค้งสุดท้าย");
  if (trigger.front_blocked === true) parts.push("มีคู่แข่งอยู่ด้านหน้าในเลนเดียวกัน ห่างไม่เกิน 20 คะแนน");
  if (has(trigger, "nearby_uma_count")) parts.push(`มีคู่แข่ง ${trigger.nearby_uma_count} คนหรือมากกว่าในกลุ่ม`);
  if (has(trigger, "skill_use_count_min")) parts.push(`ใช้สกิลแล้วอย่างน้อย ${trigger.skill_use_count_min} ครั้งในการแข่งขันนี้`);
  if (trigger.used_rush === false) parts.push("ยังไม่เคยใช้ Rush ในการแข่งขันนี้");
  else if (trigger.used_rush === true) parts.push("หลังจากใช้ Rush ในการแข่งขัน");
  if (has(trigger, "position_group")) parts.push(`เมื่ออยู่ใน${GROUP_NAMES[trigger.position_group] ?? trigger.position_group}`);
  if (trigger.not_front === true) parts.push("เมื่อไม่ได้อยู่ในกลุ่มนำ");
  if (labels.length) parts.push(`(${labels.join(",")})`);
  return parts.length ? parts.join(" • ") : "ไม่มีเงื่อนไขพิเศษ";
}
const STAMINA_TOKEN = "<:Stamina:0>"; // rendered as the Stamina icon by RealSkillCard
const durationLabel = (duration) => ({ this_roll: "รอบนี้", this_turn: "เทิร์นนี้", next_turn: "เทิร์นหน้า" }[duration] ?? "");
const signed = (value) => (value >= 0 ? `+${value}` : `${value}`);

/* Same wording as the bot's describe_effect (skill_manager.py), which is what the Skills page shows for each effect. */
export function describeEffect(effect) {
  const { type, value, duration, condition } = effect;
  const conditionPart = condition ? ` (เฉพาะเมื่อ ${triggerText(condition)})` : "";
  const dur = durationLabel(duration);
  const durPart = dur ? ` (${dur})` : "";
  switch (type) {
    case "reduce_block_penalty": return `ลดโทษ Blocked ${value * 10}% สำหรับ Run ถัดไป`;
    case "modify_velocity": return `เพิ่มผลรวมการวิ่ง +${value}${durPart}${conditionPart}`;
    case "add_race_velocity_bonus": return `เพิ่มโบนัสคะแนนทอย +${value} (สะสมได้ ลดลง 1 เมื่อเริ่มเทิร์นใหม่ ต่ำสุด 0)${conditionPart}`;
    case "modify_race_stats": {
      const stats = effect.stats ?? effect.stat ?? "all";
      if (stats === "all") return `เพิ่มทุก Stats +${value} เฉพาะการแข่งขันนี้${conditionPart}`;
      if (typeof stats === "object") return `ปรับ Stats (${Object.entries(stats).map(([stat, delta]) => `${title(stat)} ${signed(delta)}`).join(", ")}) เฉพาะการแข่งขันนี้${conditionPart}`;
      return `เพิ่ม ${title(stats)} +${value} เฉพาะการแข่งขันนี้${conditionPart}`;
    }
    case "modify_roll_floor": return `เพิ่มแต้มขั้นต่ำของลูกเต๋า +${value}${durPart}`;
    case "modify_roll_cap": return `ปรับแต้มสูงสุดลูกเต๋า ${signed(value)}${durPart}`;
    case "modify_roll_cap_floor":
    case "cap_floor": return `เพิ่มแต้มสูงสุดลูกเต๋าและขั้นต่ำของลูกเต๋า ${effect.floor ?? value}${durPart}${conditionPart}`;
    case "add_dkh": return `เพิ่มจำนวนลูกเต๋าและจำนวนลูกที่เลือก +${value}${durPart}${conditionPart}`;
    case "add_d": return `เพิ่มจำนวนลูกเต๋า +${value}${durPart}${conditionPart}`;
    case "add_kh": return `เพิ่มจำนวนลูกที่เลือก +${value}${durPart}`;
    case "recover_stamina": return `ฟื้นฟู ${STAMINA_TOKEN} +${Number(value || 0) * 10}%${conditionPart}`;
    case "modify_current_speed": return `เร่งความเร็วปัจจุบัน ${value} ระดับ${conditionPart}`;
    case "modify_current_speed_delta": {
      const amount = Math.abs(Number(value || 0));
      if (Number(value || 0) < 0) return `ลด CurrentSpeed ของเป้าหมาย ${amount}`;
      return effect.target?.scope === "self" ? `เพิ่ม CurrentSpeed ให้ตัวเอง ${amount}` : `เพิ่ม CurrentSpeed ของเป้าหมาย ${amount}`;
    }
    case "resolve_pending_lane_now": return "ย้ายไป Lane ที่ตั้งรอไว้ทันที";
    case "self_heal_stamina": return `ฟื้นฟู ${STAMINA_TOKEN} ให้ตัวเอง +${Number(value || 0) * 10}%`;
    case "reduce_stamina": return `ลด ${STAMINA_TOKEN} เป้าหมาย -${value}`;
    case "force_rush": return "บังคับเป้าหมายใช้ Rush";
    case "flat_total": return `ปรับคะแนนทันที ${signed(value)}`;
    case "modify_gold_range": return `เพิ่มระยะตรวจ In Pack +${value}`;
    case "modify_enemy_gold_range": return `ลดระยะตรวจ In Pack ของศัตรู ${value}`;
    case "modify_gold_lane_range": return `ปรับช่วงเลน In Pack ของตัวเอง ${signed(value)}${durPart}`;
    case "modify_enemy_gold_lane_range": return `ลดช่วงเลน In Pack ของศัตรู ${Math.abs(value)}${durPart}`;
    case "block_reroll": return "ทำให้ไม่สามารถใช้ Reroll ได้";
    case "force_path_bonus": return `เปลี่ยนผลของเส้นทาง +${value}`;
    case "modify_start_loss": return `ลดผลเสียช่วงออกตัว ${value}`;
    case "modify_speed_cap": return `เพิ่มเพดานความเร็วสูงสุด +${value} (ตลอดการแข่งขัน)${conditionPart}`;
    default: return JSON.stringify(effect);
  }
}

export function effectText(skill) {
  return skill.effects.map((effect) => describeEffect(effect));
}

/* Can this skill be used right now? Same order as the bot: Cooldown, then the trigger conditions, then Mana.
   situation: { style, phase, path, mana, group, used, cooldowns: { [skillId]: turnsLeft } } */
export function checkSkillUse(skill, situation) {
  const left = situation.cooldowns?.[skill.id] ?? 0;
  if (left > 0) return { ok: false, step: "cooldown", reason: `ยังติด Cooldown อีก ${left} เทิร์น` };
  const t = skill.trigger || {};
  if (t.style && t.style !== situation.style) return { ok: false, step: "condition", reason: `ใช้ได้เฉพาะสาย ${t.style} แต่คุณเป็นสาย ${situation.style}` };
  if (t.lastspurt && situation.phase !== 4) return { ok: false, step: "condition", reason: `ใช้ได้เฉพาะ Phase 4 แต่ตอนนี้เป็น Phase ${situation.phase}` };
  if (has(t, "phase_min") && has(t, "phase_max") && (situation.phase < t.phase_min || situation.phase > t.phase_max)) {
    const range = t.phase_min === t.phase_max ? `Phase ${t.phase_min}` : `Phase ${t.phase_min}-${t.phase_max}`;
    return { ok: false, step: "condition", reason: `ใช้ได้เฉพาะ ${range} แต่ตอนนี้เป็น Phase ${situation.phase}` };
  }
  if (t.last_corner && !situation.lastCorner) return { ok: false, step: "condition", reason: "ใช้ได้เฉพาะในโค้งสุดท้าย แต่เทิร์นนี้ไม่ใช่" };
  if (has(t, "path_type") && t.path_type !== situation.path) return { ok: false, step: "condition", reason: `ใช้ได้เมื่ออยู่บน${PATH_NAMES[t.path_type]} แต่เทิร์นนี้เป็น${PATH_NAMES[situation.path]}` };
  if (has(t, "position_group") && t.position_group !== situation.group) return { ok: false, step: "condition", reason: `ใช้ได้เมื่ออยู่ใน${GROUP_NAMES[t.position_group]} แต่คุณอยู่ใน${GROUP_NAMES[situation.group]}` };
  if (t.not_front && situation.group === "front") return { ok: false, step: "condition", reason: "ใช้ไม่ได้เมื่ออยู่ในกลุ่มนำ" };
  if (has(t, "skill_use_count_min") && (situation.used ?? 0) < t.skill_use_count_min) return { ok: false, step: "condition", reason: `ต้องใช้สกิลมาแล้วอย่างน้อย ${t.skill_use_count_min} ครั้ง แต่ตอนนี้ใช้ไป ${situation.used ?? 0}` };
  if (situation.mana < skill.cost) return { ok: false, step: "mana", reason: `Mana ไม่พอ ต้องใช้ ${skill.cost} แต่มี ${situation.mana}` };
  return { ok: true, step: "ok", reason: `ผ่านทั้ง Cooldown เงื่อนไข และ Mana (จ่าย ${skill.cost})` };
}
