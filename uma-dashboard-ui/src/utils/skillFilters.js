// Filters shared by the skill data book and the profile skill library.
export const SKILL_RARITY_OPTIONS = [
  { value: "all", label: "ทั้งหมด" },
  { value: "common", label: "Common" },
  { value: "rare", label: "Rare" },
  { value: "unique", label: "Unique" },
];

export const SKILL_ICON_FILTERS = [
  { value: "concentration", label: "สมาธิออกตัว", icon: "Concentration_rare" },
  { value: "acceleration", label: "เพิ่มความเร่ง", icon: "acceleration" },
  { value: "velocity", label: "เพิ่มผลรวมการวิ่ง", icon: "velocity" },
  { value: "recovery", label: "ฟื้นฟู Stamina", icon: "stamina" },
  { value: "decreaseVelocity", label: "ลดความเร็วคู่แข่ง", icon: "DecreaseVelocity_rare" },
  { value: "reduceSta", label: "ลด Stamina คู่แข่ง", icon: "ReduceSTA_rare" },
  { value: "lookup", label: "มองทาง / ขยายระยะกลุ่ม", icon: "lookup" },
  { value: "blind", label: "บดบังการมองคู่แข่ง", icon: "Blind_rare" },
  { value: "navigation", label: "เปลี่ยนเลน", icon: "navigation" },
  { value: "uniqueVelocity", label: "Unique เพิ่มผลรวมการวิ่ง", icon: "UniqueVelocity" },
  { value: "uniqueAcceleration", label: "Unique เพิ่มความเร่ง", icon: "UniqueAcceleration" },
  { value: "uniqueRecovery", label: "Unique ฟื้นฟู Stamina", icon: "UniqueRecovery" },
  { value: "passive", label: "สกิลติดตัว", icon: "passive" },
];

export const SKILL_ICON_VARIANTS = {
  concentration: ["Concentration", "Concentration_rare"],
  acceleration: ["Acceleration", "Acceleration_rare", "acceleration"],
  velocity: ["Velocity", "Velocity_rare", "velocity"],
  recovery: ["Recovery", "Recovery_rare", "stamina"],
  decreaseVelocity: ["DecreaseVelocity", "DecreaseVelocity_rare"],
  reduceSta: ["ReduceSTA", "ReduceSTA_rare"],
  lookup: ["LookUp", "LookUp_rare", "lookup"],
  blind: ["Blind", "Blind_rare"],
  navigation: ["Navigation", "Navigation_rare", "navigation"],
  uniqueVelocity: ["UniqueVelocity"],
  uniqueAcceleration: ["UniqueAcceleration"],
  uniqueRecovery: ["UniqueRecovery"],
  passive: ["Passive", "Passive_rare", "passive"],
};

export const DEFAULT_SKILL_CATEGORIES = {
  aptitude: [{ value: "all", label: "ทั้งหมด" }],
  detail: [{ value: "all", label: "ทั้งหมด" }],
};

export const EMPTY_SKILL_FILTERS = { aptitude: "all", detail: "all", rarity: "all", icons: [] };

export function getSkillRarity(icon) {
  const iconKey = String(icon || "");
  if (iconKey.startsWith("Unique")) return "unique";
  if (iconKey.endsWith("_rare")) return "rare";
  return "common";
}

export function hasSkillFilters({ aptitude, detail, rarity, icons }) {
  return aptitude !== "all" || detail !== "all" || rarity !== "all" || icons.length > 0;
}

export function matchesSkillFilters(skill, { aptitude, detail, rarity, icons }) {
  return (aptitude === "all" || Boolean(skill.aptitude_categories?.includes(aptitude)))
    && (detail === "all" || Boolean(skill.detail_categories?.includes(detail)))
    && (rarity === "all" || getSkillRarity(skill.icon) === rarity)
    && (icons.length === 0 || icons.some((filter) => SKILL_ICON_VARIANTS[filter]?.includes(skill.icon)));
}

// Name followed by the running style / track type the skill is limited to,
// e.g. "Steady Gait (Medium, Pace)".
export function getSkillDisplayName(skill) {
  const name = skill.name || skill.id;
  const limits = (skill.aptitude_categories || []).map((key) => key.charAt(0).toUpperCase() + key.slice(1));
  return limits.length ? `${name} (${limits.join(", ")})` : name;
}
