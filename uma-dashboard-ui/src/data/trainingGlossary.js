import rules from "./systemGuideRules.json";

const percent = (value) => `${Math.round(value * 100)}%`;
const range = rules.packRange;
const laneTolerance = rules.packLaneTolerance;

/* Keywords the narrator can link to. First occurrence per step becomes clickable and opens a short explanation. */
export const GLOSSARY = {
  phase: { label: "Phase", aliases: ["Phase"], summary: "สนามแบ่งเป็น 4 ช่วงเท่า ๆ กัน เรียกว่า Phase 1 ถึง Phase 4", points: [
    "สนาม 8 เทิร์น Phase ละ 2 เทิร์น สนาม 12 เทิร์น Phase ละ 3 เทิร์น และสนาม 16 เทิร์น Phase ละ 4 เทิร์น",
    "Phase เปลี่ยนตารางเต๋าและความเร็วสูงสุดของแต่ละสายวิ่ง",
    "Guts เริ่มมีผลตั้งแต่ Phase 3",
  ] },
  inPack: { label: "In Pack", aliases: ["In Pack"], pack: "in", summary: "สถานะที่คุณอยู่ในกลุ่มนักวิ่ง ตรวจจาก Score ตอนเริ่มเทิร์น", points: [
    `มีคู่แข่งอย่างน้อย 1 คนที่ Score ห่างไม่เกิน ${range} และเลนต่างไม่เกิน ${laneTolerance}`,
    "ระบบใช้ตารางเต๋าชุด In Pack (วงขอบทองในแผนที่)",
    "บางสายได้เต๋าดีขึ้นเมื่ออยู่ในกลุ่ม บางสายกลับแย่ลง ดูตารางเต๋าของสายนั้น",
  ] },
  offPack: { label: "Off Pack", aliases: ["Off Pack"], pack: "out", summary: "สถานะที่คุณวิ่งแยกจากกลุ่ม ไม่มีคู่แข่งอยู่ในระยะ", points: [
    `ไม่มีคู่แข่งที่ Score ห่างไม่เกิน ${range} และเลนต่างไม่เกิน ${laneTolerance}`,
    "ระบบใช้ตารางเต๋าชุด Off Pack (วงขอบเทาในแผนที่)",
    "บางสายเด่นตอนวิ่งเดี่ยว เช่น Front ตั้งแต่ Phase 2",
  ] },
  speed: { label: "ความเร็วปัจจุบัน", aliases: ["ความเร็วปัจจุบัน"], summary: "ค่าที่กำหนดว่าเต๋าแต่ละลูกมีค่าสูงสุดเท่าไร", points: [
    "เริ่มจากค่าของสายวิ่ง + 0.5 × Speed แล้วเร่งขึ้นทุกเทิร์นจนถึงเพดานของ Phase",
    "ค่าสูงสุดของเต๋าเท่ากับความเร็วปัจจุบัน (ปัดลง) และค่าต่ำสุดคือ 1 ใน 4 ของค่าสูงสุด",
    "เนินขึ้นลดความเร็ว 5% ในเทิร์นนั้น และ Rush เพิ่ม Score เท่ากับความเร็วนี้",
  ] },
  accel: { label: "ความเร่ง", aliases: ["ค่าเร่งความเร่ง"], summary: "ความเร็วที่เพิ่มขึ้นในแต่ละเทิร์น", points: [
    "ค่าเร่ง = (0.6 + ค่าสายวิ่งตาม Phase × Power × 2) × ความถนัดสนาม",
    "Power ยิ่งสูง ยิ่งเร่งไว และแต่ละสายเร่งแรงต่างกันใน Phase ต่างๆ",
    "สกิลหรือ Zone ที่เร่งความเร็วปัจจุบันเหมือนเร่งเพิ่มอีก 1 ครั้งทันที",
  ] },
  score: { label: "Score", aliases: ["Score"], summary: "คะแนนสะสมที่ใช้จัดอันดับ", points: [
    "เพิ่มขึ้นทุกครั้งที่คุณ Run",
    "ผู้ที่มี Score สะสมสูงสุดเมื่อจบสนามเป็นผู้ชนะ",
  ] },
  run: { label: "Run", aliases: ["Run"], summary: "การทอยเต๋าเดินในเทิร์นนี้ ใช้คำสั่ง /game run", points: [
    "ทำได้หนึ่งครั้งต่อเทิร์น",
    "ทอยเต๋าตามตารางของสาย แล้วรวมกับโบนัสเป็นคะแนนรวมในเทิร์น",
    "คะแนนนั้นเพิ่มเข้า Score สะสม",
  ] },
  stamina: { label: "Stamina", aliases: ["Stamina"], summary: "พลังสำรองที่ใช้จ่ายทุกครั้งที่ Run", points: [
    "เริ่มแข่งด้วย 800 + (100 × ค่า Stamina)",
    "ต้นทุนขึ้นกับเลน เลนวงนอกแพงกว่าวงใน และเนินขึ้นแพงเป็น 2 เท่า",
    "ถ้าพลังไม่พอจ่าย จะเกิด Fatigue",
  ] },
  fatigue: { label: "Fatigue", aliases: ["Fatigue"], summary: "โทษเมื่อ Stamina ไม่พอจ่ายต้นทุนของ Run", points: [
    "คะแนนรวมในเทิร์นลดลง แต่ยังวิ่งต่อได้",
    "ค่า Guts ไม่ช่วยลดโทษนี้",
  ] },
  draft: { label: "Draft", aliases: ["Draft"], summary: "วิ่งตามหลังคู่แข่งเพื่อประหยัดพลัง", points: [
    "เมื่อมีคู่แข่งนำหน้าในเลนเดียวกันและอยู่ในระยะ In Pack",
    `ต้นทุน Stamina ของ Run นั้นลดลง ${percent(1 - rules.draftFactor)}`,
  ] },
  blocked: { label: "Blocked", aliases: ["Blocked"], summary: "โทษอัตโนมัติเมื่อวิ่งแซงตอนมีคู่แข่งขวางอยู่", points: [
    "เกิดเมื่อคะแนนรวมในเทิร์นจะพาคุณวิ่งผ่านคู่แข่งที่อยู่ข้างหน้าในเลนเดียวกัน",
    `โทษ ${percent(rules.blockStep)} ต่อคนที่วิ่งผ่าน แล้วหัก Power 1 จุดเปอร์เซ็นต์ต่อ Power 1 แต้ม`,
    `โทษสูงสุดถูกจำกัดไว้ที่ ${percent(rules.blockCap)}`,
  ] },
  block: { label: "Delay", aliases: ["Delay"], summary: "แอ็กชันชะลอตัว (ถอย Score) ที่คุณเลือกใช้ตอนสรุปเทิร์น เพื่อดึงผู้ตามเข้ากลุ่ม", points: [
    "ใช้เมื่อมีผู้ตามหลังที่อยู่เลยระยะ In Pack ไปเล็กน้อย",
    "คุณถอย Score เท่าที่จำเป็นเพื่อให้ระยะห่างเหลือเท่าระยะ In Pack",
    "ใช้ได้ 1 ครั้งต่อเทิร์น ต่างจาก Blocked ที่เป็นโทษอัตโนมัติ",
  ] },
  rush: { label: "Rush", aliases: ["Rush"], summary: "แอ็กชันเพิ่ม Score ทันที ที่ใช้ตอนสรุปเทิร์น", points: [
    "เพิ่ม Score ทันทีเท่าความเร็วปัจจุบัน (ปัดเป็นจำนวนเต็ม อย่างน้อย 1)",
    "เสีย Stamina 5% ของค่าสูงสุด (อย่างน้อย 1)",
    "ใช้ได้ 1 ครั้งต่อการแข่ง",
  ] },
  witReroll: { label: "Wit Reroll", aliases: ["Wit Reroll"], summary: "สิทธิ์ทอยผลใหม่อีกชุด ที่ใช้ได้เมื่อเต๋าพื้นฐานออกมาต่ำ", points: [
    "มี 2 ครั้ง แยกจาก Reroll ปกติ",
    "ใช้ได้เมื่อผลเต๋าพื้นฐานต่ำกว่าเกณฑ์ที่คำนวณจาก Wit",
    "ผลใหม่ดีกว่าผลเดิม หลังคิดโทษเลนและ Stamina แล้ว",
  ] },
  reroll: { label: "Reroll", aliases: ["Reroll"], summary: "ปุ่มทอยคะแนนรวมในเทิร์นใหม่หลัง Run", points: [
    "เริ่มแข่งด้วย Reroll ปกติ 2 ครั้ง",
    "ผลใหม่แทนผลเดิม และอาจต่ำกว่าเดิมก็ได้",
  ] },
  mana: { label: "Mana", aliases: ["Mana"], summary: "ทรัพยากรที่ใช้จ่ายค่าสกิล", points: [
    "เริ่มแข่งด้วย 100 + (10 × ค่า Wit)",
    "ฟื้นทุกเทิร์นตามค่า Wit และความถนัดสายวิ่ง",
  ] },
  zone: { label: "Zone", aliases: ["Zone"], summary: "ความสามารถพิเศษที่คุณประกอบเองก่อนแข่ง", points: [
    `ใช้ได้ 1 ครั้งต่อการแข่ง และมี ${rules.zonePoints} แต้ม ใช้ 1 แต้มต่อ 1 ระดับ`,
    `เลือกแต่ละทางได้สูงสุด ${rules.zoneMaxPerField} ระดับ`,
    "ตั้งในหน้าโปรไฟล์บนเว็บ",
  ] },
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const TERM_BY_ALIAS = Object.fromEntries(Object.entries(GLOSSARY).flatMap(([key, entry]) => entry.aliases.map((alias) => [alias, key])));
// Longest alias first so "Wit Reroll" wins over "Reroll" and "Blocked" over "Block".
const aliasPattern = Object.keys(TERM_BY_ALIAS).sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
export const TERM_REGEX = new RegExp(`(?<![A-Za-z])(${aliasPattern})(?![A-Za-z])`, "g");
