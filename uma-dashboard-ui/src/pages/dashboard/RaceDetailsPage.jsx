import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, MoveRight, RotateCcw, RotateCw } from "lucide-react";
import { IS_MAIN_WEB } from "../../api/appConfig";
import RaceChampions from "../../components/RaceChampions";
import RaceCourseWeather from "../../components/RaceCourseWeather";
import RaceFanRewards from "../../components/RaceFanRewards";
import RaceHistoryDetailModal from "../../components/RaceHistoryDetailModal";
import RacePathModal from "../../components/RacePathModal";
import { RaceGrade, RaceWeather } from "../../components/RaceRecordParts";
import Toast from "../../components/Toast";
import { Button, Pagination } from "../../components/ui";
import { RACE_PATH_ICONS } from "../../data/racePathIcons";
import { describeCourse } from "../../utils/raceCourseInfo.js";
import { describeRaceRecord } from "../../utils/raceRecord.js";
import { getRaceImage } from "../../utils/raceSchedule.js";
import "../../styles/raceFormList.css";
import "../../styles/raceDetailPage.css";

const RACE_PATHS = {
  1: { label: "ทางตรง", color: "straight" },
  2: { label: "ทางโค้ง", color: "curve" },
  3: { label: "เนินขึ้น", color: "uphill" },
  4: { label: "เนินลง", color: "downhill" },
};
const RACE_PHASES = ["Start", "Mid", "Late", "Last Spurt"];
// Right-handed courses are run clockwise.
const DIRECTION_ICONS = { right: RotateCw, left: RotateCcw, straight: MoveRight };
const EMPTY_HISTORY = {
  all: "ยังไม่มีการแข่งขันที่จบแล้วในสนามนี้",
  official: "ยังไม่มีการแข่งขันทางการที่จบแล้วในสนามนี้",
  practice: "ยังไม่มีการซ้อมที่คุณดูได้ในสนามนี้",
};

function getRacePhaseRows(race) {
  const path = Array.isArray(race?.path) ? race.path : [];
  const totalTurns = Number(race?.turn) || path.length;
  if (!totalTurns || path.length === 0) return [];

  return RACE_PHASES.map((label, phaseIndex) => {
    const turns = path.flatMap((pathId, index) => {
      const phase = Math.min(3, Math.ceil((index + 1) / (totalTurns / 4)) - 1);
      return phase === phaseIndex ? [{ pathId, turn: index + 1 }] : [];
    });
    return { label, phase: phaseIndex + 1, turns };
  });
}

const getRacePath = (pathId) => RACE_PATHS[pathId] || { label: `เส้นทาง ${pathId}`, color: "straight" };

/** "ทางตรง 6" for every path type the course actually has, in path id order. */
function getRouteSummary(phaseRows) {
  const counts = new Map();
  phaseRows.flatMap(({ turns }) => turns).sort((a, b) => a.pathId - b.pathId).forEach(({ pathId }) => {
    const { label } = getRacePath(pathId);
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return [...counts].map(([label, count]) => `${label} ${count}`);
}

/** The course the way a racecard states it: Nakayama · Turf 2500m (Long) · วนขวา */
function CourseLine({ course }) {
  const DirectionIcon = DIRECTION_ICONS[course.direction?.key];
  const distance = course.metres
    ? `${course.metres}m${course.distanceClass ? ` (${course.distanceClass})` : ""}`
    : course.distanceClass;
  return (
    <p className="race-detail-course">
      {course.venue && <span>{course.venue}</span>}
      {(course.surface || distance) && (
        <span>
          {course.surface && <span className={`race-detail-surface is-${course.surface.key}`}>{course.surface.label}</span>}
          {distance}
        </span>
      )}
      {course.direction && <span><DirectionIcon size={18} strokeWidth={2.4} aria-hidden="true" />{course.direction.label}</span>}
    </p>
  );
}

function HistoryRow({ record, onSelect }) {
  const race = describeRaceRecord({ ...record, running_style: record.winner_running_style, final_score: record.winner_score });
  return (
    <button type="button" className="race-detail-record" onClick={() => onSelect(record)}>
      <time dateTime={record.finished_at || undefined}>{race.date}</time>
      <span className="race-detail-record-winner">
        <strong><span className="race-sr">ผู้ชนะ </span>{record.winner_name || "-"}</strong>
        {record.winner_trainer_name && <small>เทรนเนอร์ {record.winner_trainer_name}</small>}
      </span>
      <span className="race-detail-record-meta">
        {race.style && <span>{race.style}</span>}
        {race.weather && race.weather.key !== "none" && <RaceWeather weather={race.weather} showLabel />}
      </span>
      <span className="race-detail-record-score">{race.score !== null && <><b>{race.score.toLocaleString()}</b> คะแนน</>}</span>
      <em className={race.official ? "is-official" : "is-practice"}>{race.official ? "ทางการ" : "ซ้อม"}</em>
    </button>
  );
}

export default function RaceDetailsPage({
  race,
  profileType,
  history,
  historyCount,
  historyLoading,
  historyError,
  historyRecordType,
  historyPage,
  historyPageCount,
  onHistoryRecordTypeChange,
  onHistoryPageChange,
  onSelectHistory,
  onBack,
  onCreateRaceRoom,
  onOpenReplay,
  selectedRaceResult,
  onCloseHistoryDetail,
  toast,
  onCloseToast,
}) {
  const historyTitleRef = useRef(null);
  const [openTurn, setOpenTurn] = useState(null);
  const phaseRows = getRacePhaseRows(race);
  const course = describeCourse(race);
  const facts = [
    { label: "ช่วงที่จัด", value: course.when.join(" · ") },
    { label: "เวลาแข่ง", value: course.timeOfDay?.label },
    { label: "จำนวนเทิร์น", value: course.turns && `${course.turns} เทิร์น` },
    { label: "Gate สูงสุด", value: course.maxGates && `${course.maxGates} Gate` },
  ].filter(({ value }) => value);

  const showAllWinners = () => {
    onHistoryRecordTypeChange("official");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    historyTitleRef.current?.focus({ preventScroll: true });
    historyTitleRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  };

  return (
    <main className={`race-detail-page profile-theme-${profileType}`}>
      <div className="race-detail-nav">
        <button type="button" onClick={onBack}><ArrowLeft size={17} aria-hidden="true" /> กลับรายการสนาม</button>
        <span>Races <i>/</i> {race.name}</span>
      </div>

      <header className="race-detail-hero">
        <div className="race-detail-hero-copy">
          <h1>{course.title} <RaceGrade grade={course.grade} /></h1>
          <CourseLine course={course} />
          {course.story && <p className="race-detail-story">{course.story}</p>}
          {!IS_MAIN_WEB && <Button variant="primary" onClick={onCreateRaceRoom}>สร้างห้องแข่ง</Button>}
        </div>
        <img className="race-detail-cover" src={getRaceImage(race)} alt="" width="512" height="256" />
        {facts.length > 0 && (
          <dl className="race-detail-facts">
            {facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        )}
      </header>

      <div className="race-detail-columns">
        <RaceChampions key={race.id} stageKey={race.id} onOpen={onSelectHistory} onShowAll={showAllWinners} />
        <RaceCourseWeather race={race} />
      </div>

      <section className="race-detail-panel" aria-labelledby="race-route-title">
        <h2 id="race-route-title">เส้นทางการแข่งขัน</h2>
        <p className="race-detail-note">{[course.turns && `${course.turns} เทิร์น`, ...getRouteSummary(phaseRows)].filter(Boolean).join(" · ")}{phaseRows.length > 0 && " · กดที่เทิร์นเพื่อดูผลของเส้นทาง"}</p>
        {phaseRows.length ? <div className="race-detail-phase-list">
          {phaseRows.map(({ phase, label, turns }) => <div className={`race-detail-phase phase-${phase}`} key={phase}>
            <div className="race-detail-phase-label" id={`race-phase-${phase}`}><span>PHASE {phase}</span>{" "}<strong>{label}</strong></div>
            {turns.length ? <div className="race-detail-turn-grid" role="group" aria-labelledby={`race-phase-${phase}`} style={{ "--turn-count": turns.length }}>
              {turns.map(({ pathId, turn }) => {
                const path = getRacePath(pathId);
                return <button type="button" className={`race-detail-turn is-${path.color}`} style={{ "--turn-order": turn }} onClick={() => setOpenTurn({ pathId, turn, phase, phaseLabel: label })} aria-haspopup="dialog" key={turn}>
                  <span><span className="race-sr">เทิร์น </span>{turn}</span>
                  <img src={RACE_PATH_ICONS[pathId] || RACE_PATH_ICONS[1]} alt="" />
                  <strong>{path.label}</strong>
                </button>;
              })}
            </div> : <p className="race-detail-turn-empty">ไม่มีเทิร์นใน Phase นี้</p>}
          </div>)}
        </div> : <p className="race-detail-empty-route">สนามนี้ยังไม่มีข้อมูลเส้นทาง</p>}
      </section>

      {openTurn && <RacePathModal
        {...openTurn}
        lastCorner={openTurn.pathId === 2 && openTurn.turn === race.path.lastIndexOf(2) + 1}
        profileType={profileType}
        onClose={() => setOpenTurn(null)}
      />}

      <RaceFanRewards required={course.fansRequired} rewards={course.fansRewards} profileType={profileType} />

      <section className="race-detail-panel" aria-labelledby="race-history-title">
        <div className="race-detail-history-heading">
          <h2 id="race-history-title" ref={historyTitleRef} tabIndex={-1}>ประวัติการแข่งขัน <small>({historyCount})</small></h2>
          <label className="race-history-record-filter">
            <span>ประเภท</span>
            <select value={historyRecordType} onChange={(event) => onHistoryRecordTypeChange(event.target.value)}>
              <option value="all">ทั้งหมด</option>
              <option value="official">ทางการ</option>
              <option value="practice">ซ้อม</option>
            </select>
          </label>
        </div>
        {historyLoading ? <p className="race-history-status">กำลังโหลดประวัติการแข่งขัน...</p> : historyError ? <p className="race-history-status is-error">{historyError}</p> : history.length ? (
          <div className="race-detail-records">
            {history.map((record) => <HistoryRow key={record.race_id} record={record} onSelect={onSelectHistory} />)}
            <Pagination page={historyPage} pageCount={historyPageCount} onPageChange={onHistoryPageChange} label="ประวัติการแข่งขัน" />
          </div>
        ) : <p className="race-history-status">{EMPTY_HISTORY[historyRecordType] || EMPTY_HISTORY.all}</p>}
      </section>

      {selectedRaceResult && createPortal(
        <div className={`profile-theme-${profileType} profile-theme-portal`}>
          <RaceHistoryDetailModal
            raceId={selectedRaceResult.race_id}
            fallback={selectedRaceResult}
            onClose={onCloseHistoryDetail}
            onOpenReplay={onOpenReplay}
          />
        </div>,
        document.body
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={onCloseToast} />}
    </main>
  );
}
