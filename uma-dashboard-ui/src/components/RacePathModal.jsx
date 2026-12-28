/** @jsxImportSource @stat-icons */
import { Dices } from "lucide-react";
import speedIcon from "../assets/icons/Speed.webp";
import { RACE_PATH_ICONS } from "../data/racePathIcons";
import { Dialog } from "./ui";

// Mirrors get_path_effect() in UmaDnDBot/utils/race/race_tracks.py. Update both together.
const PATHS = {
  1: {
    color: "straight", label: "ทางตรง",
    stamina: "ใช้ตามเลนที่วิ่ง",
    dice: "ไม่ปรับหน้าลูกเต๋า",
  },
  2: {
    color: "curve", label: "ทางโค้ง",
    stamina: "ใช้ตามเลนที่วิ่ง",
    dice: "ค่าสูงสุดของลูกเต๋าลดลง 5 และ Wit ทุก 1 แต้ม เพิ่มทั้งค่าสูงสุดและต่ำสุด 1",
  },
  3: {
    color: "uphill", label: "เนินขึ้น",
    stamina: "ค่าที่เสียจากเลนเพิ่มเป็น 2 เท่า",
    dice: "โบนัสคะแนนจาก Power คูณ 3",
    speed: "ความเร็วปัจจุบันลดลง 5% หนึ่งครั้ง",
  },
  4: {
    color: "downhill", label: "เนินลง",
    stamina: "ไม่เสีย Stamina จากเลน",
    dice: "ค่าสูงสุดและต่ำสุดของลูกเต๋าเพิ่มขึ้น 1.5 เท่าของค่า Wit",
  },
};

// Stat names in text get their game icon from @stat-icons, so "Stamina" needs no icon of its own.
const EFFECT_ROWS = [
  ["stamina", "Stamina", null],
  ["dice", "ลูกเต๋า / คะแนน", <Dices size={18} aria-hidden="true" />],
  ["speed", "ความเร็ว", <img src={speedIcon} alt="" />],
];

export default function RacePathModal({ pathId, turn, phase, phaseLabel, lastCorner, profileType, onClose }) {
  const path = PATHS[pathId] || PATHS[1];
  return <Dialog onClose={onClose} className={`race-path-modal is-${path.color}`} labelledBy="race-path-title" profileType={profileType}>
    <header className="race-path-head">
      <img src={RACE_PATH_ICONS[pathId] || RACE_PATH_ICONS[1]} alt="" />
      <div>
        <p>เทิร์น {turn} · Phase {phase} {phaseLabel}</p>
        <h2 id="race-path-title">{path.label}</h2>
      </div>
    </header>
    <dl className="race-path-effects">
      {EFFECT_ROWS.filter(([key]) => path[key]).map(([key, name, icon]) => <div key={key}>
        <dt>{icon}{name}</dt>
        <dd>{path[key]}</dd>
      </div>)}
    </dl>
    {lastCorner && <p className="race-path-corner">โค้งสุดท้ายของสนาม: สกิลที่ต้องใช้ในโค้งสุดท้ายทำงานได้ที่เทิร์นนี้</p>}
  </Dialog>;
}
