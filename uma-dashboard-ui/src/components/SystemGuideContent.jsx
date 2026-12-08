import { useState } from "react";
import { Sparkles, Wind } from "lucide-react";
import { RACE_PATH_ICONS } from "../data/racePathIcons";
import rules from "../data/systemGuideRules.json";
import { RUNNING_STYLES } from "../data/systemGuide";
import { raceImageMap } from "../utils/raceSchedule";
import { useGameConfig } from "../api/useGameConfig";
import { getGradeImage } from "../utils/grade";
import speedIcon from "../assets/icons/Speed.webp";
import staminaIcon from "../assets/icons/Stamina.webp";
import powerIcon from "../assets/icons/Power.webp";
import gutIcon from "../assets/icons/Gut.webp";
import witIcon from "../assets/icons/Wit.webp";
import skillGuideImage from "../assets/image/Skill.webp";
import zoneGuideImage from "../assets/image/Zone.webp";

const PHASES = ["Start", "Mid", "Late", "Last Spurt"];
const PATHS = [
  { id: 1, label: "ทางตรง", name: "Straight", detail: "ใช้ Stamina ตามฐานของเลน ไม่มีการปรับค่าเต๋าจากเส้นทางเพิ่มเติม", cost: "ฐานเลน ×1" },
  { id: 2, label: "ทางโค้ง", name: "Curve", detail: "แคปเต๋าลด 5 แล้วเพิ่ม Wit ให้ทั้งแคปและค่าต่ำสุดของเต๋าในเทิร์นนั้น", cost: "ฐานเลน ×1" },
  { id: 3, label: "เนินขึ้น", name: "Uphill", detail: "โบนัส Power หลังความถนัด ×3 และลดความเร็วปัจจุบัน 5% หนึ่งครั้งในเทิร์นนั้น การ Reroll ในเทิร์นเดียวกันไม่หักความเร็วซ้ำ", cost: "ฐานเลน ×2" },
  { id: 4, label: "เนินลง", name: "Downhill", detail: "เพิ่มหน้าลูกเต๋าสูงสุดและต่ำสุดเท่ากับ floor(Wit ×1.5) และไม่ใช้ Stamina ในเทิร์นนั้น", cost: "Stamina ที่ต้องใช้ในเลน ×0" },
];

export function GuideSection({ id, title, intro, children }) {
  return <section className="system-guide-section" id={id} aria-labelledby={`${id}-title`}><h2 id={`${id}-title`}>{title}</h2>{intro && <p className="system-guide-intro">{intro}</p>}{children}</section>;
}

function Note({ children, title }) {
  return <aside className="system-guide-note">{title && <strong>{title}</strong>}<div>{children}</div></aside>;
}

function Table({ title, headings, rows }) {
  return <div className="system-guide-table-scroll" role="region" aria-label={title} tabIndex={0}><table className="system-guide-table"><caption>{title}</caption><thead><tr>{headings.map((heading) => <th scope="col" key={heading}>{heading}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => cellIndex === 0 ? <th scope="row" key={cellIndex}>{cell}</th> : <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

const fatigueFormula = (config) => (
  Number.isFinite(config?.stamina_penalty_base_percent) && Number.isFinite(config?.stamina_penalty_guts_reduction)
    ? (config.stamina_penalty_guts_reduction > 0
      ? `max(0, ${config.stamina_penalty_base_percent} - ${config.stamina_penalty_guts_reduction} * Guts)%`
      : `${config.stamina_penalty_base_percent}%`)
    : "ไม่สามารถโหลดค่าโทษจากบอทได้"
);

export function StatsSkillsZoneGuide() {
  const { config } = useGameConfig();
  const fatigueAtFive = Number.isFinite(config?.stamina_penalty_base_percent) && Number.isFinite(config?.stamina_penalty_guts_reduction)
    && config.stamina_penalty_guts_reduction > 0
    ? Math.max(0, config.stamina_penalty_base_percent - 5 * config.stamina_penalty_guts_reduction)
    : null;
  const stats = [
    { name: "Speed", icon: speedIcon, color: "#289ed0", summary: "ขยายเพดานความเร็วและเพิ่มแต้มทุกครั้งที่วิ่ง", items: ["โบนัสคะแนนรวมในเทิร์น +2 × Speed", "เพิ่มความเร็วเริ่มต้น +0.5 × Speed", "เพดานความเร็วใช้ Speed หลังคูณ Distance aptitude และปัดเป็นจำนวนเต็ม", "ความเร็วเริ่มต้นยังเป็นค่าของสายวิ่ง แล้วค่อยเร่งขึ้นถึงเพดาน"], example: "Speed 5 → โบนัส Run +10 และความเร็วเริ่มต้น +2.5; ถ้าความถนัดระยะ G เพดานเพิ่ม +5" },
    { name: "Stamina", icon: staminaIcon, color: "#e5787b", summary: "พลังสำรองที่พาคุณวิ่งจนถึงเทิร์นสุดท้าย", items: ["Stamina เริ่มต้น = 800 + (100 × Stamina)", "โบนัสคะแนนรวมในเทิร์น +1 × Stamina", "เมื่อพลังไม่พอจ่าย Run จะเกิด Fatigue ลดคะแนนรวมในเทิร์น แต่ยังวิ่งต่อได้ (ไม่ขึ้นกับ Guts)"], example: "Stamina 5 → เริ่มแข่งด้วยพลัง 1,300 และโบนัส Run +5" },
    { name: "Power", icon: powerIcon, color: "#dd9a27", summary: "เร่งความเร็ว ฝ่าเลนแออัด และรับมือกับเนินขึ้น", items: ["เพิ่มโบนัส Run ตาม Power; บนเนินขึ้นโบนัสนี้ ×3", "ลดโทษ Blocked 1 จุดเปอร์เซ็นต์ต่อ Power 1 แต้ม", "ความเร่งต่อครั้ง = (0.6 + (ค่าสายวิ่ง × Power ×2 ×ระดับความเร่ง)) × Track aptitude", "Track aptitude มีผลกับความเร่งเท่านั้น ไม่เปลี่ยนค่า Power ที่ใช้คำนวณส่วนอื่น"], example: "Power 5 → โทษถูกบัง 1 คนลดจาก 10% เหลือ 5%" },
    { name: "Guts", icon: gutIcon, color: "#d974ab", summary: "แรงฮึดช่วงท้ายและการรับมือเมื่อพลังเริ่มหมด", items: ["Phase 3–4 ได้โบนัส Run พื้นฐาน +1 × Guts", "เพิ่ม +3 × Guts ต่อคู่แข่ง 1 คนที่คะแนน Run ของเราวิ่งชนจนถูกบัง (นับสูงสุด 2 คน) โบนัสนี้ไม่ถูกลดด้วยโทษ Blocked", "เทิร์นถัดไปนำโบนัส Guts ที่ใช้จริง (รวมโบนัสจากการถูกบัง) มาหาร 2 (ปัดลง) แล้วใช้ค่าที่สูงกว่าระหว่างโบนัสนี้กับโบนัสปัจจุบัน โดยไม่ต่ำกว่า +1 × Guts; reroll ไม่ทำให้โบนัสลดซ้ำในเทิร์นเดียวกัน", "Phase 3–4 ขณะ In Pack ลด Stamina ที่ต้องใช้ในเลนลดลง 2% × Guts", ...(config?.stamina_penalty_guts_reduction > 0 ? [`เมื่อ Stamina ไม่พอจ่าย Run, Fatigue ลดคะแนนรวมในเทิร์น = ${fatigueFormula(config)}`] : [])], example: `Guts 5: พื้นฐาน +5; บัง 1 คน +15, บัง 2 คนขึ้นไป +30 (รวมพื้นฐาน +35) เทิร์นถัดไปเหลือ +17 ถ้าไม่ถูกบังอีก (ขั้นต่ำ +5); In Pack ลด Stamina ที่ใช้ของเลนลง 10%${fatigueAtFive === null ? "" : `; Fatigue ลดผล ${fatigueAtFive}%`}` },
    { name: "Wit", icon: witIcon, color: "#20a993", summary: "ทรัพยากรสกิล โอกาสแก้เต๋า และการอ่านเส้นทาง", items: ["Mana เริ่มต้น = 100 + (10 × Wit)", "ฟื้น Mana ต่อเทิร์น = round((10 + 2 × Wit) × Style aptitude)", "Wit Reroll 2 สิทธิ์ต่อการแข่ง ใช้ได้เมื่อผลรวมเต๋าที่เลือก ก่อนโบนัส ต่ำกว่า round(25 × Wit × Style aptitude)", "Wit เพิ่ม floor / cap ของเต๋าบนโค้งและเนินลง"], example: "Wit 5, ความถนัดสาย G → Mana 150, ฟื้น 20 ต่อเทิร์น, เกณฑ์ Reroll ต่ำกว่า 125" },
  ];
  const zoneRows = [
    ["เพิ่มคะแนนรวมในเทิร์น", `+${rules.zoneValue.flat} ต่อระดับ`, "รอการวิ่งครั้งถัดไป"],
    ["เพิ่ม d / kh", `+${rules.zoneValue.add_dkh} ทั้งคู่ต่อระดับ`, "เพิ่มลูกเต๋าและจำนวนที่เก็บ; ถ้ากติกาไม่มี kh จะรวมทุกลูก"],
    ["เพิ่ม Floor / Cap", `+${rules.zoneValue.cap_floor} ทั้งคู่ต่อระดับ`, "รอการวิ่งครั้งถัดไป"],
    ["ฟื้น Stamina", `+${rules.zoneValue.self_heal_stamina}% ต่อระดับ`, "ฟื้นทันที ไม่เกิน Stamina สูงสุด"],
    ["เร่งความเร็วปัจจุบัน", `${rules.zoneValue.modify_current_speed} ครั้งต่อระดับ`, "เร่งความเร็วปัจจุบันทันทีตามสูตรของสายวิ่ง"],
    ["เพิ่มเพดานความเร็วสูงสุด", `+${rules.zoneValue.race_speed} ต่อระดับ`, "เพิ่มเพดานความเร็วตลอดการแข่งขัน โดยไม่เพิ่ม Speed stat"],
    ["ลดโทษ Blocked", `−${rules.zoneValue.reduce_block_penalty}% ต่อระดับ`, "ลดโทษก่อนจำกัดเพดาน สำหรับ Run ถัดไป"],
  ];
  return <>
    <GuideSection id="stats" title="ค่าสถานะทั้ง 5" intro="Stats เป็นฐานของนักวิ่ง แต่ผลที่เกิดจริงยังขึ้นกับความถนัด เส้นทาง และจังหวะของการแข่งขัน">
      <div className="system-stat-list">{stats.map(({ name, icon, color, summary, items, example }) => <div className="system-stat-entry" key={name} style={{ "--stat-color": color }}><div className="system-stat-name"><span><img src={icon} alt="" /></span><h3>{name}</h3></div><div><p>{summary}</p><ul>{items.map((item) => <li key={item}>{item}</li>)}</ul><div className="system-guide-example">{example}</div></div></div>)}</div>
      <Note title="Stats กับทรัพยากรระหว่างแข่ง">ค่า Stamina และ Wit ในโปรไฟล์เป็น Stat ส่วน Stamina ที่เหลือและ Mana เป็นทรัพยากรที่ลดหรือฟื้นได้ระหว่างแข่ง สกิลบางชนิดปรับ Stat เฉพาะการแข่งโดยไม่เปลี่ยนโปรไฟล์ถาวร</Note>
    </GuideSection>
    <GuideSection id="aptitudes" title="ความถนัดที่ตรงสนาม" intro="ระบบเลือกใช้ความถนัดตามพื้นสนาม ระยะ และสายวิ่งที่เลือกในการแข่งขันนั้น">
      <div className="system-aptitude-ranks">{Object.entries(rules.aptitudeModifier).map(([rank, modifier]) => <div key={rank}><img src={getGradeImage(rank)} alt={`Rank ${rank}`} /><span>+{Math.round((modifier - 1) * 100)}%</span></div>)}</div>
      <Table title="ความถนัดส่งผลกับอะไร" headings={["ประเภท", "ค่าที่นำไปปรับ", "ตัวอย่าง"]} rows={[["Track · Turf / Dirt", "คูณผลความเร่งต่อครั้งเป็นขั้นสุดท้าย ไม่เปลี่ยน Power ของคะแนนและการลด Blocked", "Turf C → ความเร่งที่ได้ ×1.20"], ["Distance · Sprint / Mile / Medium / Long", "คูณ Speed สำหรับเพดาน และเพิ่มเปอร์เซ็นต์คะแนนรวมในเทิร์น ก่อนโทษเลน/พลัง", "Medium B → Speed ×1.25 และผลรวม Run +25%"], ["Style · Front / Pace / Late / End", "คูณ Mana ที่ฟื้นและเกณฑ์ Wit Reroll", "Wit 5, Pace A → ฟื้น round(20 ×1.30) = 26"]]} />
      <p>ถ้าแข่ง Turf / Medium และเลือก End จะใช้ความถนัด Turf, Medium และ End เท่านั้น ความถนัดระยะอื่นหรือสายที่ไม่ได้เลือกไม่มีผลในรอบนี้</p>
    </GuideSection>
    <GuideSection id="skills" title="สกิล: เลือกจังหวะให้ตรงเงื่อนไข" intro="เตรียมสกิล 4 ช่องก่อนแข่ง แล้วใช้สกิลที่พร้อมทำงานในเทิร์นนั้น">
      <div className="system-skill-parts">{[["Cooldown", "รอกี่เทิร์นก่อนใช้ซ้ำ"], ["Mana", "Wit Mana ที่ต้องจ่าย"], ["Target", "ส่งผลกับใคร"], ["Trigger", "ใช้ได้เมื่อไร"], ["Effect", "เกิดผลอะไร"]].map(([name, detail]) => <div key={name}><strong>{name}</strong><span>{detail}</span></div>)}</div>
      <p>ระบบตรวจคูลดาวน์ ตามด้วยเงื่อนไข และ Mana ก่อนใช้ผลสกิล สกิลที่กดสำเร็จจ่าย Mana ทันที กดหลายสกิลในเทิร์นเดียวได้เมื่อมีทรัพยากรพอและผ่านทุกเงื่อนไข โดยใช้ก่อน Run ของตัวเอง</p>
      <div className="system-guide-two-col"><div><h3>ผลที่รอการวิ่ง</h3><p>เพิ่มคะแนน จำนวนเต๋า จำนวนที่เก็บ ค่าต่ำสุด หรือแคปเต๋า ระบบเก็บเป็นบัฟไว้ใช้ในการทอย แล้วล้างผลสำหรับรอบนั้นหลังใช้</p></div><div><h3>ผลที่เกิดทันที</h3><p>ฟื้นหรือลด Stamina เพิ่มความเร็ว ย้ายไปเลนที่จอง ขยายระยะ In Pack บังคับ Rush หรือปรับ Stat ระหว่างแข่ง ตามเอฟเฟกต์ของสกิล</p></div></div>
      <figure className="system-guide-image-example"><img src={skillGuideImage} alt="ตัวอย่างหน้ารายละเอียดสกิล Masterful Gambit พร้อมเงื่อนไขและผลของสกิล" loading="lazy" /><figcaption><strong>ตัวอย่างรายละเอียดสกิล</strong><p>การ์ดสกิลแสดงเงื่อนไขการทำงานและผลที่เกิดขึ้น เพื่อใช้ประกอบการวางแผนก่อนแข่ง</p></figcaption></figure>
      <p>Trigger อาจกำหนดสายวิ่ง Phase พื้นสนาม ระยะ หรือชนิดเส้นทาง สกิล Debuff ที่ติดแท็กจะเลือกคู่แข่งในเลนเดียวกัน ส่วน Passive ทำงานอัตโนมัติครั้งแรกที่ผ่านเงื่อนไขในช่วงเริ่มเทิร์น โดยยังตรวจ Mana และกติกาห้อง อ่านรายละเอียดสกิลที่เลือกก่อนจัด Loadout เสมอ</p>
    </GuideSection>
    <GuideSection id="zone" title="Zone ที่คุณประกอบเอง" intro={`Zone เป็นความสามารถพิเศษอีกชุด แยกจากสกิล 4 ช่อง มีแต้มเริ่มต้น ${rules.zonePoints} แต้ม ทุกทางใช้ 1 แต้มต่อระดับ และเลือกแต่ละทางได้ไม่เกิน ${rules.zoneMaxPerField} ระดับ`}>
      <div className="system-zone-banner"><Sparkles size={30} /><div><strong>หนึ่งครั้งที่เปลี่ยนจังหวะของการแข่งขัน</strong><p>จัด Build ก่อนลงสนาม ใช้ก่อน Run และใช้ได้ 1 ครั้งต่อการแข่งขัน</p></div></div>
      <figure className="system-guide-image-example is-zone"><img src={zoneGuideImage} alt="ตัวอย่างหน้า Zone ในโปรไฟล์ แสดงสนามที่เลือกและโบนัสจาก Zone" loading="lazy" /><figcaption><strong>Zone ที่เลือกใช้ในโปรไฟล์</strong><p>Zone มีทั้งเอฟเฟกต์จากสนามที่เลือกและทางเลือกเสริมสำหรับปรับแผนการวิ่ง</p></figcaption></figure>
      <Table title="เอฟเฟกต์ Zone" headings={["ทางเลือก", "ผลต่อระดับ", "เวลาที่เกิดผล"]} rows={zoneRows} />
      <div className="system-guide-two-col"><div className="system-guide-build"><h3>เน้นผลวิ่ง</h3><p>เพิ่มคะแนนรวมในเทิร์น 3 ระดับ + d / kh 2 ระดับ</p><strong>คะแนนรวมในเทิร์น +60, d +2, kh +2</strong></div><div className="system-guide-build"><h3>เน้นยืนระยะ</h3><p>ฟื้น Stamina 3 ระดับ + ความเร่ง 2 ระดับ</p><strong>ฟื้นพลัง 30% ของค่าสูงสุด, เร่ง 2 ระดับ</strong></div></div>
      <p>ผลคะแนนและเต๋ามีผลกับ Run ถัดไป ส่วนการฟื้นพลังและเร่งความเร็วเกิดทันที เลือกเทิร์นที่สายวิ่งได้เปรียบ หรือใช้ฟื้นพลังให้ทันก่อนเกิด Fatigue</p>
    </GuideSection>
    <GuideSection id="preparation" title="เตรียมพร้อมก่อนวิ่ง">
      <ol className="system-guide-flow"><li>จัด Stats และความถนัดให้เข้ากับสนาม</li><li>เตรียมสกิล 4 ช่องและ Build Zone</li><li>อ่านเส้นทาง เลน และ Stamina ก่อนใช้ Skill / Zone</li><li>Run แล้วดูผล; ใช้ Reroll เมื่อจำเป็นและมีสิทธิ์</li><li>หลังทุกคนวิ่ง เลือกเลนของเทิร์นถัดไป แล้ว Confirm</li></ol>
    </GuideSection>
  </>;
}

export function RacesGuide() {
  const [raceId, setRaceId] = useState("TakarazukaKinen");
  const race = rules.raceExamples.find((item) => item.id === raceId);
  return <>
    <GuideSection id="course" title="สนามหนึ่งแห่งมีอะไรบ้าง" intro="ข้อมูลสนามบอกทั้งทรัพยากรที่ต้องใช้และเงื่อนไขของสกิลที่คุณเตรียมไป">
      <dl className="system-course-parts">{[["ชื่อรายการ / สถานที่", "บอกว่าแข่งรายการไหน ที่สนามใด และเกรดของการแข่งขัน"], ["พื้นสนาม", "Turf (สนามหญ้า) หรือ Dirt (สนามดิน) เลือกความถนัด Track ที่นำมาใช้"], ["ระยะทาง / ทิศทาง", "ระยะเป็นเมตรและทิศทางวิ่งของ Course ระยะกำหนดประเภทความถนัด Distance"], ["ลำดับเส้นทาง", "ทางตรง โค้ง เนินขึ้น และเนินลง ถูกเรียงไว้ล่วงหน้าทีละเทิร์น"], ["Fans / กติกาห้อง", "เงื่อนไขเข้าร่วม รางวัล และตัวเลือกที่เจ้าของห้องกำหนด"]].map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}</dl>
    </GuideSection>
    <GuideSection id="distance" title="ระยะทาง จำนวนเทิร์น และ Phase">
      <Table title="การแบ่งระยะจาก Course ในระบบ" headings={["ระยะ", "ระยะทาง", "เทิร์นที่พบบ่อย", "Phase ละ"]} rows={[["Sprint", "ไม่เกิน 1,400 m", "8", "2 เทิร์น"], ["Mile", "มากกว่า 1,400 ถึง 1,800 m", "8", "2 เทิร์น"], ["Medium", "มากกว่า 1,800 ถึง 2,400 m", "12", "3 เทิร์น"], ["Long", "มากกว่า 2,400 m", "16", "4 เทิร์น"]]} />
      <Note title="จำนวนเทิร์นจริงดูจากลำดับเส้นทาง">ระบบใช้จำนวนช่องใน Path เป็นจำนวนเทิร์น สนามปัจจุบันใช้รูปแบบ 8 / 12 / 16 ตามตาราง สำหรับสนามที่กำหนดเอง ให้ยึดจำนวนช่อง Path ของสนามนั้นเป็นหลัก</Note>
      <div className="system-phase-strip">{PHASES.map((phase, index) => <div key={phase}><span>Phase {index + 1}</span><strong>{phase}</strong></div>)}</div>
      <p>แบ่งสนามเป็น 4 Phase จากจำนวนเทิร์นทั้งหมด: Phase = ceil(เทิร์นปัจจุบัน ÷ (จำนวนเทิร์นทั้งหมด ÷4)) ตัวอย่างสนาม 12 เทิร์น: P1 เทิร์น 1–3, P2 เทิร์น 4–6, P3 เทิร์น 7–9 และ P4 เทิร์น 10–12</p>
    </GuideSection>
    <GuideSection id="paths" title="สี่รูปแบบเส้นทาง" intro="ผลของเส้นทางใช้กับ Run ในเทิร์นนั้น วางสกิลและพลังให้พร้อมก่อนถึงช่วงสำคัญ">
      <div className="system-path-list">{PATHS.map(({ id, label, name, detail, cost }) => <div key={id}><span className={`system-path-icon is-path-${id}`}><img src={RACE_PATH_ICONS[id]} alt="" /></span><div><h3>{label} <small>{name}</small></h3><p>{detail}</p><strong>การใช้ Stamina: {cost}</strong></div></div>)}</div>
      <p>ค่าเต๋าใช้ความเร็วปัจจุบันปัดเศษลงเป็นฐาน แล้วปรับแคปด้วยเส้นทางและบัฟ ค่าต่ำสุดเริ่มที่ floor(แคปหลังปรับ ×0.25) ก่อนเพิ่ม floor จาก Wit และสกิล ส่วนแดดจัดเพิ่ม Stamina ที่ต้องใช้ได้แม้เป็นเนินลง</p>
    </GuideSection>
    <GuideSection id="course-example" title="ลองอ่านเส้นทางจริง">
      <label className="system-guide-field" htmlFor="system-race-example">เลือกสนามตัวอย่าง<select id="system-race-example" value={raceId} onChange={(event) => setRaceId(event.target.value)}>{rules.raceExamples.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="system-race-example"><img src={raceImageMap[race.id]} alt={race.name} loading="lazy" /><div><h3>{race.name}</h3><p>{race.course.venue} · {race.track === "turf" ? "Turf" : "Dirt"} · {race.course.distance_m.toLocaleString()} m</p><strong>{race.distanceType} / {race.turns} เทิร์น</strong><p>ทิศทาง {race.course.direction === "right" ? "วนขวา" : race.course.direction === "left" ? "วนซ้าย" : "ทางตรง"}</p></div></div>
      <div className="system-course-path" aria-label={`เส้นทาง ${race.name}`}>{race.path.map((id, index) => {
        const path = PATHS.find((item) => item.id === id);
        return <div key={`${race.id}-${index}`} className={`is-path-${id}`}><span>Turn {index + 1}</span><img className="system-course-path-icon" src={RACE_PATH_ICONS[id]} alt="" /><strong>{path.label}</strong><small>P{Math.min(4, Math.ceil((index + 1) / (race.turns / 4)))}</small></div>;
      })}</div>
    </GuideSection>
    <GuideSection id="weather" title="อากาศและกติกาห้อง">
      <div className="system-guide-two-col"><div><h3>แดดและฝน</h3><p>แดดจัดเพิ่มการใช้ Stamina +{rules.sunnyCost} ต่อ Run ก่อนลดด้วย Draft ส่วนฝนจะสุ่ม 2 เลนเปียกสำหรับเทิร์นถัดไป เลนเปียกลดความเร่งของเทิร์นนั้น 50% โดยไม่ลดผลคะแนนที่วิ่งไปแล้ว</p></div><div><h3>อ่านกติกาก่อนเข้าร่วม</h3><p>ห้องอาจปิด Skill / Zone, ห้าม Debuff หรือเปิด Dream Mode ซึ่งทำให้ Stats หลักทั้ง 5 เป็น 8 เฉพาะการแข่งนั้น แต่ความถนัดยังคงมีผล</p></div></div>
    </GuideSection>
  </>;
}

export function LanesGuide() {
  const { config } = useGameConfig();
  const [lane, setLane] = useState(2);
  const [power, setPower] = useState(5);
  const [blockers, setBlockers] = useState(1);
  const maxBasePower = config?.max_core_stat ?? 12;
  const effectivePower = Math.min(power, maxBasePower);
  const blockPercent = blockers === 0 ? 0 : Math.min(rules.blockCap * 100, Math.max(Math.min(blockers * rules.blockStep, rules.blockPowerFloor) * 100, blockers * rules.blockStep * 100 - effectivePower));
  const displayedBlockPercent = Math.round(blockPercent);
  return <>
    <GuideSection id="lane-basics" title="เลนคือพื้นที่ของแผนวิ่ง" intro="สนามแบบเทิร์นมี 6 เลน จากวงใน (1) ไปวงนอก (6) เลนส่งผลต่อพลัง การเข้าใกล้กลุ่ม และพื้นที่ที่ใช้แซง">
      <p>เลนเริ่มต้นจัดจากลำดับออกตัว หลังทุกคน Run แล้ว คุณเลือกเลน 1–6 ที่จะใช้ในเทิร์นถัดไป ระบบย้ายให้เมื่อเริ่มเทิร์นใหม่ สกิลย้ายเลนบางชนิดสามารถย้ายไปเลนที่จองไว้ได้ทันที</p>
      <div className="system-lane-map" aria-label="เลือกเลนเพื่อดู Stamina ที่ต้องใช้"><div className="system-lane-map-heading"><span>วงใน</span><span>ตำแหน่งนักวิ่งเป็นตัวอย่าง</span></div>{Object.entries(rules.laneCosts).map(([number, cost]) => <button type="button" className={Number(number) === lane ? "is-selected" : ""} key={number} aria-pressed={Number(number) === lane} onClick={() => setLane(Number(number))}><b>{number}</b><span className="system-lane-line"><i className="system-lane-demo-runner">คุณ</i>{Number(number) === 2 && <i className="system-lane-demo-opponent">คู่แข่ง</i>}</span><strong>{cost} STA</strong></button>)}<div className="system-lane-map-heading"><span>วงนอก</span><span>เลือกเลนเพื่อเปรียบเทียบพลัง</span></div></div>
    </GuideSection>
    <GuideSection id="lane-cost" title="พลังที่ใช้ในเลน" intro="เลยในใช้ Stamina น้อยกว่า ส่วนเลนนอกแม้จะใช้ Stamina มากกว่า แต่ก็มีโอกาสที่คนจะเลือกวิ่งน้อยทำให้มีโอกาสถูก Block หรือ In Pack ลดลง เลือกเลนให้เข้ากับแผนและ Stamina ที่เหลือ">
      <div className="system-lane-cost-summary" aria-live="polite"><span>Lane {lane}</span><strong>{rules.laneCosts[lane]} <small>STA / Run บนทางตรง</small></strong><p>บนเนินขึ้น {rules.laneCosts[lane] * 2} STA · เนินลง 0 STA ก่อนอากาศและ Draft</p></div>
      <Note title="เทิร์นแรกและการลด Stamina">เทิร์นที่ 1 ใช้จะ 100 Stamina ทุกเลนก่อนคูณผลจากเส้นทาง หลังจากเทิร์นที่ 2 จึงใช้ Stamina อิงค่าจากเลนปัจจุบัน แดดจัดจะเพิ่มการใช้ Stamina +10 แล้วค่อยลด Stamina ที่ใช้ลง 10% หากได้ Draft ปัดเป็นจำนวนเต็ม</Note>
      <p>เมื่อพลังเหลือไม่พอจ่าย Run จะเกิด Fatigue และลดผลวิ่ง {fatigueFormula(config)} หลังคิดโทษการบัง พลังลดได้ถึง 0 และยังวิ่งต่อได้</p>
    </GuideSection>
    <GuideSection id="draft" title="Draft: เก็บแรงหลังคู่แข่ง">
      <div className="system-draft-illustration"><Wind size={32} /><span>คุณ</span><i /><span>คู่แข่งด้านหน้า</span></div>
      <p>อยู่ตามหลังในเลนเดียวกัน และคู่แข่งอยู่ในระยะ In Pack ของคุณ จะลด Stamina ที่ต้องจ่ายในเทิร์นลง {Math.round((1 - rules.draftFactor) * 100)}% เช่น Lane 2 บนทางตรง 100 → 90 STA</p>
    </GuideSection>
    <GuideSection id="blocked" title="Blocked: เมื่อจังหวะแซงถูกบัง" intro="เกิดอัตโนมัติเมื่อคะแนนรวมในเทิร์นนั้นของคุณจะผ่านตำแหน่งคู่แข่งที่อยู่ข้างหน้าในเลนเดียวกัน โดยเทียบตำแหน่งก่อนวิ่ง">
      <div className="system-guide-formula">โทษ = min(20%, max(0, max(5%, จำนวนคนที่บัง ×10% − Power ×1%) − ลดจากสกิล / Zone))</div>
      <div className="system-block-demo"><div><label htmlFor="system-block-power">Power <strong>{effectivePower}</strong></label><input id="system-block-power" type="range" min="0" max={maxBasePower} value={effectivePower} onChange={(event) => setPower(Number(event.target.value))} /><small>สูงสุด {maxBasePower}</small><label htmlFor="system-block-count">คู่แข่งในเลนที่จะแซงผ่าน<select id="system-block-count" value={blockers} onChange={(event) => setBlockers(Number(event.target.value))}>{[0, 1, 2, 3].map((number) => <option value={number} key={number}>{number} คน</option>)}</select></label></div><output aria-live="polite"><small>โทษต่อคะแนนรวมในเทิร์น</small><strong>−{displayedBlockPercent}%</strong><span>คะแนนรวมในเทิร์น 100 → {Math.round(100 - blockPercent)} คะแนน</span></output></div>
      <p>Power ช่วยลดโทษ แต่ลดได้ไม่ต่ำกว่า {rules.blockPowerFloor * 100}% (เมื่อถูกบังอย่างน้อย 1 คน) ถ้ามีคู่แข่ง 3 คนและ Power 6 จะคิดค่าโทษ Blocked เป็น 30% − 6% = 24% แล้วจำกัดเหลือโทษสูงสุด 20% ส่วนมีคู่แข่ง 1 คนและ Power 12 จะลดจาก 10% ได้แค่ถึง {rules.blockPowerFloor * 100}% การลดจากสกิล / Zone คิดต่อจากขั้นนี้และลดต่ำกว่า {rules.blockPowerFloor * 100}% ได้ การเลือกเลนที่มีโอกาศโล่งก่อนเร่งแซงช่วยเลี่ยงการถูก Blocked ได้</p>
    </GuideSection>
    <GuideSection id="block-action" title="Delay และ Rush ในช่วงสรุปเทิร์น">
      <div className="system-guide-two-col"><div><h3>Delay · ถอยเข้าหากลุ่ม</h3><p>ลดคะแนนของผู้ใช้เพื่อกลับเข้าสู่ระยะ In Pack กับคู่แข่งด้านหลังที่ใกล้ที่สุดในเลนเดียวกันหรือเลนติดกัน ใช้เมื่อยังอยู่นอกระยะของคู่แข่งด้านหลัง และต้องถอยไม่เกิน 20 คะแนน ใช้ได้ 1 ครั้งต่อเทิร์น</p><div className="system-guide-example">คุณ 150, คู่แข่ง 120, ระยะ In Pack 20 → ลดคะแนนตัวเองลง 10 คะแนน คุณเหลือ 140</div></div><div><h3>Rush · ขยับขึ้นหน้า</h3><p>เพิ่มคะแนนขึ้นทันทีเท่ากับความเร็วปัจจุบัน (ปัดเป็นจำนวนเต็ม อย่างน้อย 1) โดยใช้ Stamina 5% ของ Stamina สูงสุด (ปัดเป็นจำนวนเต็ม อย่างน้อย 1) ใช้ได้ 1 ครั้งต่อการแข่งขัน ต้องมี Stamina เหลือพอและใช้ได้ในช่วงสรุปเทิร์น</p><div className="system-guide-example">Stamina สูงสุด 1,300 → จ่าย 65 STA และความเร็วปัจจุบัน 22 → เพิ่มคะแนน 22 คะแนน</div></div></div>
      <Note>แอ็กชัน Delay คือการจัดตำแหน่งด้วยการถอยคะแนนของตัวเอง ส่วน Blocked คือโทษการบังที่คำนวณอัตโนมัติขณะ Run หลังเลือก Delay / Rush แล้วจะล็อกแอ็กชันช่วงสรุปเทิร์นของผู้เล่น</Note>
    </GuideSection>
  </>;
}

const diceLabel = (rule) => `${rule.d}d${rule.kh === undefined ? "" : `kh${rule.kh}`}`;

export function RunningStylesGuide() {
  const [styleId, setStyleId] = useState("Front");
  const [keep, setKeep] = useState(2);
  const style = RUNNING_STYLES.find((item) => item.id === styleId);
  const caps = rules.maxSpeedPhase[styleId];
  const scales = rules.accelerationScale[styleId];
  const rolls = [7, 19, 11, 16];
  const selected = [...rolls].sort((a, b) => b - a).slice(0, keep);
  return <>
    <GuideSection id="style-selector" title="เลือกสายวิ่งของคุณ">
      <div className="system-style-selector" aria-label="เลือกสายวิ่ง">{RUNNING_STYLES.map((item) => <button type="button" key={item.id} className={styleId === item.id ? "is-selected" : ""} style={{ "--style-color": item.color }} aria-pressed={styleId === item.id} onClick={() => setStyleId(item.id)}><strong>{item.id}</strong><span>{item.thai}</span></button>)}</div>
      <div className="system-style-story" style={{ "--style-color": style.color }} aria-live="polite"><span className="system-style-emblem">{style.id.slice(0, 1)}</span><div><h3>{style.name} <small>{style.thai}</small></h3><p>{style.summary}</p><dl><div><dt>จังหวะได้เปรียบ</dt><dd>{style.strengths}</dd></div><div><dt>แผนการเล่น</dt><dd>{style.strategy}</dd></div><div><dt>สิ่งที่ต้องดู</dt><dd>{style.caution}</dd></div></dl></div></div>
    </GuideSection>
    <GuideSection id="style-phases" title={`ความเร็วและโบนัสของ ${styleId}`}>
        <div className="system-speed-phases">{[[caps.start, "เริ่มต้น", "Start"], [caps.mid, "Phase 1-2", "Mid"], [caps.late, "Phase 3-4", "Late"]].map(([cap, label, note], index) => <div key={index} style={{ "--style-color": style.color }}><span>{label}</span><strong>{cap}</strong><div><i style={{ width: `${cap / 25 * 100}%` }} /></div><small>{note}</small></div>)}</div>
        <Note title="ความเร็วเริ่มต้นกับเพดานระหว่าง Phase">ค่าตัวแรกเป็นความเร็วตอนออกตัว ใน Phase 1 และ 2 เพดานใช้ค่า Mid + Speed หลังความถนัดระยะ เมื่อเข้า Phase 3 และ 4 จึงเปลี่ยนเป็นค่า Late + Speed หลังความถนัดระยะ (ใช้ค่าเดียวกันทั้งสอง Phase) ความเร็วค่อย ๆ เร่งถึงเพดาน ไม่ได้กระโดดเป็นค่าตารางทันที</Note>
        <Table title={`สูตรลูกเต๋าและความเร่ง ${styleId}`} headings={["Phase", "เพดานพื้นฐาน", "ค่าสายวิ่ง", "Off Pack", "In Pack"]} rows={PHASES.map((phase, index) => [<span key={phase}>P{index + 1} · {phase}</span>, index < 2 ? caps.mid : caps.late,`${Math.round(scales[index] * 100)}%`, diceLabel(rules.dicePreset[styleId].White[index + 1]), diceLabel(rules.dicePreset[styleId].Gold[index + 1])])} />
        <div className="system-guide-formula">ความเร่งต่อครั้ง = (0.6 + (ค่าสายวิ่ง × Power ×2 ×ระดับความเร่ง)) × Track aptitude</div>
        <p>ระดับความเร่งปกติคือ 1; Skill / Zone อาจเรียกการเร่งด้วยระดับที่สูงขึ้น ถ้า Power 5 ใน Phase 1 ของ {styleId} จะเพิ่มความเร็ว {Number((0.6 + scales[0] * 5 * 2).toFixed(3))} ต่อครั้งก่อนคูณ Track aptitude โดยไม่เกินเพดาน เลนเปียกลดค่าความเร่งลง 50% แล้วจึงคูณ Track aptitude เป็นขั้นสุดท้าย</p>
        <Note>โบนัสคะแนนพื้นฐานใช้ร่วมกันทุกสาย: Speed ×2 + Stamina + Power; ตั้งแต่ Phase 3 เพิ่ม Guts ×1 และโบนัส Guts ต่อคนที่บังเมื่อถูกบัง โบนัสความเร็วสะสมจะเข้าฐานคะแนนก่อน แล้วคำนวณโทษ Blocked และ Fatigue เป็นขั้นท้าย ความต่างของแต่ละสายอยู่ที่เพดาน ความเร่ง และตารางเต๋า</Note>
    </GuideSection>
    <GuideSection id="dice" title="อ่านลูกเต๋า d และ kh" intro="d คือจำนวนลูกเต๋าที่ทอย และ kh คือ Keep Highest หรือจำนวนลูกที่เก็บผลสูงที่สุดมารวม">
      <div className="system-dice-example"><div className="system-dice-heading"><strong>4dkh{keep}</strong><label htmlFor="system-dice-keep">เลือกจำนวนที่เก็บ<select id="system-dice-keep" value={keep} onChange={(event) => setKeep(Number(event.target.value))}>{[1, 2, 3, 4].map((value) => <option key={value} value={value}>kh{value}</option>)}</select></label></div><div className="system-dice-rolls">{rolls.map((roll) => <span className={selected.includes(roll) ? "is-kept" : ""} key={roll}><strong>{roll}</strong><small>{selected.includes(roll) ? "เก็บ" : "ไม่เก็บ"}</small></span>)}</div><p>ทอย 4 ลูก เก็บ {keep} ลูกสูงสุด: <strong>{selected.join(" + ")} = {selected.reduce((total, value) => total + value, 0)}</strong></p><small>ตัวเลขตัวอย่างสำหรับอธิบาย ยังไม่รวมโบนัส Stats และเอฟเฟกต์</small></div>
      <p>4dkh2 หรือที่ย่อว่า 4kh2 หมายถึงทอย 4 ลูกแล้วเก็บ 2 ลูก ถ้าไม่มี kh เช่น 2d จะรวมทุกลูกที่ทอย Skill / Zone ที่เพิ่ม d +1 และ kh +1 ทำให้ 4dkh2 กลายเป็น 5dkh3 โดยจำนวนที่เก็บจะไม่เกินจำนวนที่ทอย</p>
      <p>หน้าของเต๋าไม่ได้ตายตัวเป็น d6 หรือ d20: ระบบใช้ความเร็วปัจจุบันปัดลงเป็นฐานแคป แล้วปรับด้วยเส้นทางและบัฟ ก่อนสุ่มในช่วง floor ถึง cap ของแต่ละลูก จึงต้องดูทั้งจำนวนลูกเต๋าและความเร็วที่สะสมมา</p>
    </GuideSection>
    <GuideSection id="pack" title="In Pack และ Off Pack" intro="สถานะกลุ่มใช้เลือกตารางเต๋าของสายวิ่ง และสัมพันธ์กับโบนัส Guts และ Draft">
      <div className="system-pack-rule"><strong>ระยะ Score ≤ {rules.packRange}</strong><span>และ</span><strong>ต่างเลน ≤ {rules.packLaneTolerance}</strong></div>
      <p>มีคู่แข่งอย่างน้อย 1 คนผ่านทั้งสองเงื่อนไข จึงเป็น In Pack โดยใช้คะแนน ณ ต้นเทิร์นร่วมกัน ระยะเลนและคะแนนที่นับว่าใกล้ปรับได้ด้วยสกิล In Pack ใน Phase 3–4 ช่วยลด Stamina ที่ต้องใช้ของเลนตาม Guts</p>
      <div className="system-guide-two-col"><div><h3>In Pack · อยู่กับกลุ่ม</h3><p>ใช้ตาราง Gold ของสายวิ่ง ลดต้นทุน Stamina ของเลนตาม Guts ใน Phase 3–4 และอาจได้ Draft หากตามหลังในเลนเดียวกัน</p></div><div><h3>Off Pack · แยกจากกลุ่ม</h3><p>ใช้ตาราง White ของสายวิ่ง ได้โบนัส Guts พื้นฐานใน Phase 3–4 สาย Front มีจังหวะที่ได้เปรียบเมื่อแยกกลุ่ม</p></div></div>
      <Note>ผู้เล่นที่แข่งเพียงคนเดียว ระบบลูกเต๋าจัดเป็น In Pack แต่ไม่มีคู่แข่งให้บัง จึงไม่มีโบนัส Guts จากการถูกบัง</Note>
    </GuideSection>
  </>;
}
