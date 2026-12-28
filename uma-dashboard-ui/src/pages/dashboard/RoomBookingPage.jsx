import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useVisiblePolling from "../../hooks/useVisiblePolling";
import { createPortal } from "react-dom";
import { ArrowLeft, CalendarClock, Check, ChevronRight, Clock3, DoorOpen, LockKeyhole, Pencil, Plus, RefreshCw, Search, Users } from "lucide-react";
import { cancelRoomBooking, createRoomBooking, getRoomBookingOptions, joinRoomBooking, listRoomBookings, updateRoomBooking, withdrawRoomBooking } from "../../api/roomBookingApi";
import { getSkillIcon } from "../../utils/getSkillIcon";
import { getGradeImage } from "../../utils/grade";
import { toAbsoluteBotUrl } from "../../utils/avatar";
import { describeRaceEffect } from "../../utils/raceEffects";
import staminaIcon from "../../assets/icons/Stamina.webp";
import speedIcon from "../../assets/icons/Speed.webp";
import powerIcon from "../../assets/icons/Power.webp";
import gutIcon from "../../assets/icons/Gut.webp";
import witIcon from "../../assets/icons/Wit.webp";
import "../../styles/roomBookingPage.css";

const TYPE_LABELS = { practice: "ห้องฝึกซ้อม", legend: "Legend Race", debut: "Debut" };
const WEATHER_LABELS = { none: "ไม่มี", random: "สุ่ม", sunny: "แดดจัด", rainy: "ฝนตก", warm: "อบอุ่น", snowy: "หิมะตก" };
// Trainers may only pick these; "warm" is admin-only.
const TRAINER_WEATHERS = ["none", "random", "sunny", "rainy", "snowy"];
const LEGEND_STAT_LABELS = { speed: "ความเร็ว", stamina: "ความอึด", power: "พลัง", gut: "ความมุ่งมั่น", wit: "ไหวพริบ" };
const LEGEND_STAT_ICONS = { speed: speedIcon, stamina: staminaIcon, power: powerIcon, gut: gutIcon, wit: witIcon };
const APTITUDE_LABELS = { turf: "สนามหญ้า", dirt: "สนามดิน", sprint: "Sprint", mile: "Mile", medium: "Medium", long: "Long", front: "Front", pace: "Pace", late: "Late", end_style: "End" };
const STAMINA_EMOJI_PATTERN = /(<a?:Stamina:\d+>)/g;
const ROOKIE_PRESET_KEYS = [
  "rookie_front",
  "rookie_pace",
  "rookie_late",
  "rookie_end",
  "rookie_alt_front",
  "rookie_alt_pace",
  "rookie_alt_late",
  "rookie_alt_end",
];

function renderSkillText(text) {
  if (!text) return null;
  return String(text).split(STAMINA_EMOJI_PATTERN).map((part, index) => /^<a?:Stamina:\d+>$/.test(part)
    ? <img key={index} src={staminaIcon} alt="Stamina" className="skill-loadout-inline-icon" />
    : part);
}
const THAI_DATE = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeZone: "Asia/Bangkok" });
const THAI_TIME = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" });

function getThaiDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function makeDefaultTime() {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", hour: "2-digit", hour12: false }).format(now));
  const minute = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", minute: "2-digit" }).format(now));
  const nextMinute = Math.ceil((minute + 1) / 30) * 30;
  const normalizedHour = hour + Math.floor(nextMinute / 60);
  if (normalizedHour >= 24) return { date: getThaiDate(new Date(now.getTime() + 86400000)), time: "10:00" };
  return { date: getThaiDate(), time: `${String(Math.max(10, normalizedHour)).padStart(2, "0")}:${String(nextMinute % 60).padStart(2, "0")}` };
}

function localDateTime(value) {
  const date = new Date(value);
  return { date: THAI_DATE.format(date), time: THAI_TIME.format(date) };
}

// Thai-time date/time inputs for an existing booking; midnight maps back to "24:00" of the previous day.
function bookingFormTime(startsAt) {
  const start = new Date(startsAt);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false }).format(start);
  if (time === "00:00") return { date: getThaiDate(new Date(start.getTime() - 60000)), time: "24:00" };
  return { date: getThaiDate(start), time };
}

function RoomCard({ room, userId, isAdmin, onJoin, onEdit, onCancel, onWithdraw, busyId }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const time = localDateTime(room.starts_at);
  const members = room.members || [];
  const isMember = members.some((member) => String(member.user_id) === String(userId));
  const isInvited = String(room.creator_id) === String(userId)
    || (room.invited_ids || []).some((id) => String(id) === String(userId));
  // Anyone signed in may register (only Umamusume race); admins bypass private rooms.
  const canJoin = Boolean(userId) && !isMember && room.status !== "failed" && (
    room.visibility === "public" || isInvited || isAdmin
  );
  // The creator (or an admin) may edit until the Discord room is created.
  const isCreator = String(room.creator_id) === String(userId);
  const canEdit = room.status === "scheduled" && (isCreator || isAdmin);
  // Cancel / withdraw only while the Discord room does not exist yet.
  const isPreOpen = room.status === "scheduled" || room.status === "failed";
  const canCancel = isPreOpen && (isCreator || isAdmin);
  const canWithdraw = isPreOpen && isMember && !isCreator;
  const isBusy = busyId === room.booking_id;
  const threadUrl = room.thread_id && room.guild_id ? `https://discord.com/channels/${room.guild_id}/${room.thread_id}` : "";

  return (
    <article className={`booking-room-card booking-room-${room.booking_type}`}>
      <div className="booking-room-time">
        <span>{time.time}</span>
        <small>{time.date}</small>
      </div>
      <div className="booking-room-main">
        <div className="booking-room-heading">
          <span className={`booking-type-mark booking-type-${room.booking_type}`}>{TYPE_LABELS[room.booking_type]}</span>
          {room.visibility === "private" && <span className="booking-private-mark"><LockKeyhole size={13} /> Private</span>}
          {room.status === "open" && <span className="booking-live-mark"><i /> เปิดห้องแล้ว</span>}
          {room.status === "creating" && <span className="booking-creating-mark">กำลังสร้างห้อง</span>}
          {room.status === "restoring" && <span className="booking-creating-mark">กำลังกู้คืนห้อง</span>}
          {room.status === "failed" && <span className="booking-failed-mark">กำลังลองเปิดห้องอีกครั้ง</span>}
        </div>
        <h3>{room.stage_name || room.stage_key}</h3>
        <p className="booking-room-by">โดย {room.creator_name} <span>·</span> {members.length} คนลงชื่อ</p>
      </div>
      <div className="booking-room-actions">
        <button className="booking-quiet-button" type="button" onClick={() => setDetailsOpen((open) => !open)} aria-expanded={detailsOpen}>
          รายละเอียด <ChevronRight size={16} className={detailsOpen ? "is-rotated" : ""} />
        </button>
        {canEdit && (
          <button className="booking-quiet-button" type="button" onClick={() => onEdit(room)}>
            <Pencil size={15} /> แก้ไข
          </button>
        )}
        {canJoin && (
          <button className="booking-join-button" type="button" onClick={() => onJoin(room)} disabled={busyId === room.booking_id}>
            {busyId === room.booking_id ? "กำลังลงชื่อ..." : "ลงชื่อเข้าร่วม"}
          </button>
        )}
        {isMember && <span className="booking-joined"><Check size={15} /> ลงชื่อแล้ว</span>}
        {canWithdraw && (
          <HoldToConfirmButton className="booking-hold-button booking-hold-compact booking-hold-danger" onConfirm={() => onWithdraw(room)} disabled={isBusy}>
            {isBusy ? "กำลังถอนชื่อ…" : "กดค้างเพื่อถอนชื่อ"}
          </HoldToConfirmButton>
        )}
        {canCancel && (
          <HoldToConfirmButton className="booking-hold-button booking-hold-compact booking-hold-danger" onConfirm={() => onCancel(room)} disabled={isBusy}>
            {isBusy ? "กำลังยกเลิก…" : "กดค้างเพื่อยกเลิกการจอง"}
          </HoldToConfirmButton>
        )}
      </div>
      {detailsOpen && (
        <div className="booking-room-details">
          <div><strong>สนาม</strong><span>{room.stage_name || room.stage_key}</span></div>
          <div><strong>ผู้สร้าง</strong><span>{room.creator_name}</span></div>
          <div><strong>ประเภท</strong><span>{TYPE_LABELS[room.booking_type]}{room.visibility === "public" ? " · free-join" : " · private"}</span></div>
          {room.settings?.weather && <div><strong>อากาศ</strong><span>{WEATHER_LABELS[room.settings.weather] || room.settings.weather}</span></div>}
          {room.settings?.fast_mode && <div><strong>Fast Mode</strong><span>เปิด · แสดงผลแบบข้อความ</span></div>}
          {room.settings?.legend_key && <div><strong>Legend</strong><span>{room.legend_name || room.settings.legend_key} · Lv.{room.settings.legend_level || 1}</span></div>}
          {room.settings?.mob_level && <div><strong>Mob</strong><span>{room.settings.mob_count || room.settings.mobs?.length || 8} ตัว · Lv.{room.settings.mob_level}</span></div>}
          {!room.settings?.mob_level && room.settings?.mobs?.length > 0 && <div><strong>Mob</strong><span>{room.settings.mobs.map((mob) => `${mob.name || mob.key} Lv.${mob.level || 1}`).join("、")}</span></div>}
          {room.status === "failed" && <div className="booking-room-open-error"><strong>สถานะเปิดห้อง</strong><span>{String(room.creator_id) === String(userId) && room.error ? room.error : "กำลังลองเปิดห้องอีกครั้ง"}</span></div>}
          <div className="booking-attendee-list"><strong>สมาชิก</strong><span>{members.map((member) => member.username).join("、") || "ยังไม่มีสมาชิก"}</span></div>
          <div><strong>การเข้าสนาม</strong><span>ผู้ลงชื่อจะถูกแท็กในเธรดเมื่อห้องเปิด แล้วกดเข้าร่วมใน Lobby เอง</span></div>
          {threadUrl && <a href={threadUrl} target="_blank" rel="noreferrer">เปิดเธรดใน Discord <ChevronRight size={15} /></a>}
        </div>
      )}
    </article>
  );
}

const HOLD_TO_CONFIRM_MS = 1200;

// Fires onConfirm only after the button is held down for HOLD_TO_CONFIRM_MS (mouse, touch, or Space/Enter).
function HoldToConfirmButton({ onConfirm, disabled, children, className = "booking-hold-button" }) {
  const [progress, setProgress] = useState(0);
  const frameRef = useRef(0);
  const startRef = useRef(0);
  const firedRef = useRef(false);

  const stop = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    startRef.current = 0;
    if (!firedRef.current) setProgress(0);
  }, []);

  const start = () => {
    if (disabled || startRef.current) return;
    firedRef.current = false;
    startRef.current = performance.now();
    const tick = (now) => {
      const ratio = Math.min((now - startRef.current) / HOLD_TO_CONFIRM_MS, 1);
      setProgress(ratio);
      if (ratio >= 1) {
        firedRef.current = true;
        startRef.current = 0;
        onConfirm();
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);
  useEffect(() => { if (!disabled) { firedRef.current = false; setProgress(0); } }, [disabled]);

  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      style={{ "--hold-progress": progress }}
      onPointerDown={(event) => { event.currentTarget.setPointerCapture?.(event.pointerId); start(); }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => { if ((event.key === " " || event.key === "Enter") && !event.repeat) { event.preventDefault(); start(); } }}
      onKeyUp={(event) => { if (event.key === " " || event.key === "Enter") stop(); }}
      onBlur={stop}
    >
      <span className="booking-hold-fill" aria-hidden="true" />
      <span className="booking-hold-label">{children}</span>
    </button>
  );
}

function BookingConfirmDialog({ summary, busy, error, onCancel, onConfirm, isEditing = false }) {
  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === "Escape" && !busy) onCancel(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [busy, onCancel]);

  return createPortal(
    <div className="booking-confirm-backdrop" onMouseDown={() => !busy && onCancel()}>
      <section className="booking-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="booking-confirm-title" onMouseDown={(event) => event.stopPropagation()}>
        <span className="booking-eyebrow">{isEditing ? "ตรวจสอบก่อนบันทึก" : "ตรวจสอบก่อนสร้าง"}</span>
        <h3 id="booking-confirm-title">{isEditing ? "ยืนยันการแก้ไขห้อง" : "ยืนยันการจองห้อง"}</h3>
        <dl className="booking-confirm-list">
          {summary.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {error && <p className="booking-form-error" role="alert">{error}</p>}
        <div className="booking-confirm-actions">
          <button type="button" className="booking-quiet-button" onClick={onCancel} disabled={busy}>กลับไปแก้ไข</button>
          <HoldToConfirmButton onConfirm={onConfirm} disabled={busy}>{busy ? (isEditing ? "กำลังบันทึก…" : "กำลังสร้าง…") : (isEditing ? "กดค้างเพื่อบันทึก" : "กดค้างเพื่อสร้างห้อง")}</HoldToConfirmButton>
        </div>
      </section>
    </div>,
    document.body
  );
}

function CreateBooking({ userId, accountRole, isAdmin, editing = null, onBack, onCreated }) {
  const isEditing = Boolean(editing);
  const defaults = useMemo(() => (editing ? bookingFormTime(editing.starts_at) : makeDefaultTime()), [editing]);
  const editSettings = editing?.settings || {};
  const [options, setOptions] = useState(null);
  const [type, setType] = useState(editing?.booking_type || "practice");
  const [fastMode, setFastMode] = useState(Boolean(editSettings.fast_mode));
  const [adminMobKey, setAdminMobKey] = useState("");
  const [stageKey, setStageKey] = useState(editing?.stage_key || "");
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time === "24:00" ? "23:59" : defaults.time);
  const [atMidnight, setAtMidnight] = useState(defaults.time === "24:00");
  const [visibility, setVisibility] = useState(editing?.visibility || "public");
  const [invitedIds, setInvitedIds] = useState(() => (editing?.invited_ids || []).map(String));
  const [memberQuery, setMemberQuery] = useState("");
  const [stageQuery, setStageQuery] = useState("");
  const [weather, setWeather] = useState(editing?.booking_type === "practice" ? editSettings.weather || "none" : "none");
  const [mobs, setMobs] = useState(() => (editing?.booking_type === "practice" ? (editSettings.mobs || []).map((mob) => ({ key: mob.key, level: Number(mob.level) || 1 })) : []));
  const [mobLevel, setMobLevel] = useState(editing?.booking_type === "practice" ? Number(editSettings.mob_level || editSettings.mobs?.[0]?.level) || 1 : 1);
  const [legendKey, setLegendKey] = useState(editSettings.legend_preset_key || "");
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    getRoomBookingOptions().then((data) => {
      setOptions(data);
      // Keep the booking's own stage/preset when editing; otherwise pick defaults.
      setStageKey((current) => (current && data.stages?.some((stage) => stage.key === current))
        ? current
        : data.stages?.find((stage) => stage.key === "Debut" || stage.name?.toLowerCase() === "debut")?.key || data.stages?.[0]?.key || "");
      setLegendKey((current) => (current && data.legend_presets?.some((preset) => preset.key === current)) ? current : data.legend_presets?.[0]?.key || "");
    }).catch((loadError) => setError(loadError.message));
  }, []);

  useEffect(() => {
    if (!selectedSkill) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedSkill(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedSkill]);

  const debutStageKey = options?.stages?.find((stage) => stage.key === "Debut" || stage.name?.toLowerCase() === "debut")?.key || stageKey;
  const selectedLegendPreset = options?.legend_presets?.find((preset) => preset.key === legendKey);
  const selectedStageKey = type === "debut" ? debutStageKey : type === "legend" ? selectedLegendPreset?.stage_key || stageKey : stageKey;
  const stageName = options?.stages?.find((stage) => stage.key === selectedStageKey)?.name || "";
  const sortedStages = useMemo(() => [...(options?.stages || [])].sort((a, b) => String(a.name || a.key).localeCompare(String(b.name || b.key), ["th", "en"], { sensitivity: "base", numeric: true })), [options]);
  const stageMatches = useMemo(() => {
    const query = stageQuery.trim().toLowerCase();
    return query ? sortedStages.filter((stage) => String(stage.name || stage.key).toLowerCase().includes(query)) : sortedStages;
  }, [sortedStages, stageQuery]);
  const stageHasMatch = stageMatches.length > 0;
  // Keep the currently selected stage in the list so the <select> value stays valid.
  const filteredStages = stageMatches.some((stage) => stage.key === selectedStageKey)
    ? stageMatches
    : [...sortedStages.filter((stage) => stage.key === selectedStageKey), ...stageMatches];
  const guestOptions = useMemo(() => [
    ...(options?.trainers || []).map((member) => ({ ...member, role: "trainer" })),
    ...(options?.players || []).map((member) => ({ ...member, role: "trainee" })),
  ].filter((member) => String(member.id) !== String(userId)), [options, userId]);
  const filteredGuests = useMemo(() => {
    const query = memberQuery.trim().toLowerCase();
    return query ? guestOptions.filter((member) => String(member.name || "").toLowerCase().includes(query)) : guestOptions;
  }, [guestOptions, memberQuery]);
  const toggleInvite = (id) => setInvitedIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);

  const rookieRosterAdded = mobs.length === ROOKIE_PRESET_KEYS.length
    && ROOKIE_PRESET_KEYS.every((key, index) => mobs[index]?.key === key);
  const addRookies = () => setMobs(ROOKIE_PRESET_KEYS.map((key) => ({ key, level: mobLevel })));
  const updateMobLevel = (level) => {
    setMobLevel(level);
    // Admin custom rosters keep per-mob levels; the level picker then applies to the next mob added.
    if (!isAdmin || rookieRosterAdded) setMobs((current) => current.map((mob) => ({ ...mob, level })));
  };
  const mobName = (key) => options?.mobs?.find((mob) => mob.key === key)?.name || key;
  const addAdminMob = () => {
    if (!adminMobKey) return;
    setMobs((current) => [...current, { key: adminMobKey, level: mobLevel }]);
  };
  const removeMobAt = (index) => setMobs((current) => current.filter((_, i) => i !== index));
  // The room type is fixed once booked; only its time, stage and settings can change.
  const typeChoices = isEditing
    ? [[type, TYPE_LABELS[type]]]
    : isAdmin
      ? Object.entries(TYPE_LABELS)
      : [["practice", TYPE_LABELS.practice]];
  const weatherChoices = isAdmin ? Object.keys(WEATHER_LABELS) : TRAINER_WEATHERS;

  const effectiveTime = atMidnight ? "24:00" : time;
  const confirmSummary = (() => {
    const rows = [
      ["ประเภทห้อง", `${TYPE_LABELS[type]}${type === "practice" || isAdmin ? (visibility === "public" ? " · เข้าร่วมอิสระ" : " · ส่วนตัว") : ""}`],
      ["สนาม", stageName || selectedStageKey],
      ["วันที่", date ? THAI_DATE.format(new Date(`${date}T12:00:00+07:00`)) : "-"],
      ["เวลา", `${effectiveTime} น. (เวลาไทย)`],
    ];
    if (type === "practice") {
      const invitedNames = guestOptions.filter((member) => invitedIds.includes(member.id)).map((member) => member.name);
      rows.push(["สมาชิกที่เชิญ", invitedNames.length ? invitedNames.join("、") : "ไม่มี"]);
      rows.push(["สภาพอากาศ", WEATHER_LABELS[weather] || weather]);
      rows.push(["Mob", !mobs.length ? "ไม่มี" : rookieRosterAdded ? `Rookie ${mobs.length} ตัว · Lv.${mobLevel}` : mobs.map((mob) => `${mobName(mob.key)} Lv.${mob.level}`).join("、")]);
    } else if (type === "legend" && selectedLegendPreset) {
      rows.push(["Legend", `${selectedLegendPreset.name} · ${selectedLegendPreset.style} · Lv.${selectedLegendPreset.legend_level}`]);
      rows.push(["Mob", `${selectedLegendPreset.mob_count || 8} ตัว · Lv.${selectedLegendPreset.mob_level}`]);
      rows.push(["สภาพอากาศ", WEATHER_LABELS[selectedLegendPreset.weather] || selectedLegendPreset.weather]);
      rows.push(["ผลการแข่ง", selectedLegendPreset.record_type === "official" ? "Official" : "Practice"]);
    } else if (type === "debut") {
      rows.push(["กติกา", "สุ่มสภาพอากาศ · Official · Mob Lv.2"]);
    }
    rows.push(["Fast Mode", fastMode ? "เปิด" : "ปิด"]);
    if (isAdmin) rows.push(["สิทธิ์", "Admin · ข้ามกฎการจองทั้งหมด"]);
    return rows;
  })();

  const submit = (event) => {
    event.preventDefault();
    setError("");
    setConfirmOpen(true);
  };

  const createConfirmed = async () => {
    setBusy(true);
    setError("");
    try {
      const baseSettings = type === "practice"
        ? { weather, mobs, ...(mobs.length && rookieRosterAdded ? { mob_level: mobLevel } : {}) }
        : type === "legend"
          ? { legend_preset_key: legendKey }
          : {};
      const settings = { ...baseSettings, fast_mode: fastMode };
      const allowsPrivate = type === "practice" || isAdmin;
      const payload = {
        user_id: String(userId), stage_key: selectedStageKey,
        date, time: effectiveTime, visibility: allowsPrivate ? visibility : "public",
        invited_ids: allowsPrivate ? invitedIds : [], settings,
      };
      if (isEditing) await updateRoomBooking(editing.booking_id, payload);
      else await createRoomBooking({ ...payload, booking_type: type });
      onCreated();
    } catch (createError) {
      setError(createError.message);
    } finally {
      setBusy(false);
    }
  };

  if (!options && !error) return <div className="booking-loading">กำลังโหลดข้อมูลสนามและสมาชิก…</div>;

  return (
    <section className="booking-create-view" aria-labelledby="booking-create-title">
      <button type="button" className="booking-back-button" onClick={onBack}><ArrowLeft size={17} /> กลับไปหน้าห้อง</button>
      <div className="booking-create-heading">
        <span className="booking-create-icon"><CalendarClock size={23} /></span>
        <div><span className="booking-eyebrow">กำหนดการแข่งขัน</span><h2 id="booking-create-title">{isEditing ? "แก้ไขห้อง" : "สร้างห้องใหม่"}</h2><p>{isEditing ? "แก้ได้จนกว่าห้องจะถูกสร้างใน Discord" : "เลือกสนามและเวลาตามเวลาไทย ห้องจะเปิดใน Discord อัตโนมัติ"}</p></div>
      </div>

      <form className="booking-form" onSubmit={submit}>
        <fieldset className="booking-type-choices">
          <legend>ประเภทห้อง</legend>
          {typeChoices.map(([value, label]) => (
            <label key={value} className={type === value ? "is-selected" : ""}>
              <input type="radio" name="booking-type" value={value} checked={type === value} onChange={() => setType(value)} />
              <span><strong>{label}</strong><small>{value === "practice" ? "Trainer ตั้งค่าได้เอง" : value === "legend" ? "ท้าทาย Legend ตาม preset" : "สนาม Debut ทางการ"}</small></span>
            </label>
          ))}
        </fieldset>

        <div className="booking-form-grid">
          <div className="booking-field">
            <label htmlFor="booking-stage-select">สนาม</label>
            {type === "practice" && (
              <div className="booking-member-search"><Search size={15} aria-hidden="true" /><input type="search" value={stageQuery} onChange={(event) => setStageQuery(event.target.value)} placeholder="ค้นหาสนาม" aria-label="ค้นหาสนาม" /></div>
            )}
            <select id="booking-stage-select" value={selectedStageKey} onChange={(event) => setStageKey(event.target.value)} disabled={type !== "practice"} required>
              {filteredStages.map((stage) => <option key={stage.key} value={stage.key}>{stage.name}</option>)}
            </select>
            {type === "practice" && stageQuery.trim() && !stageHasMatch && <small>ไม่พบสนามที่ตรงกับคำค้นหา</small>}
            {type === "debut" && <small>Debut ถูกล็อกเป็นสนาม Debut</small>}
            {type === "legend" && <small>สนามกำหนดจาก Legend preset ในไฟล์ preset</small>}
          </div>
          <label className="booking-field"><span>วันที่</span><input type="date" value={date} min={getThaiDate()} max={isAdmin ? undefined : getThaiDate(new Date(Date.now() + 7 * 86400000))} onChange={(event) => setDate(event.target.value)} required /></label>
          <label className="booking-field"><span>เวลา (ประเทศไทย)</span><input type="time" min={isAdmin ? undefined : "10:00"} max={isAdmin ? undefined : "23:59"} step="60" value={time} disabled={atMidnight} onChange={(event) => { setAtMidnight(false); setTime(event.target.value); }} required={!atMidnight} /><span className="booking-midnight-option"><input type="checkbox" checked={atMidnight} onChange={(event) => setAtMidnight(event.target.checked)} /> ระบุเป็น 24:00 น.</span></label>
          <div className="booking-time-note"><Clock3 size={15} /> {isAdmin ? "Admin เลือกเวลาและวันได้อิสระ" : "เวลาให้เลือกตั้งแต่ 10:00 ถึง 24:00 น."}</div>
        </div>

        {(type === "practice" || isAdmin) && <>
          <div className="booking-form-section">
            <div className="booking-section-heading"><div><h3>รูปแบบห้อง</h3><p>กำหนดว่าใครเข้าห้องได้</p></div></div>
            <div className="booking-visibility-switch">
              <button type="button" className={visibility === "public" ? "is-active" : ""} onClick={() => setVisibility("public")}><DoorOpen size={17} /><span><strong>เข้าร่วมอิสระ</strong><small>ทุกคนเข้าร่วมได้</small></span></button>
              <button type="button" className={visibility === "private" ? "is-active" : ""} onClick={() => setVisibility("private")}><LockKeyhole size={17} /><span><strong>ส่วนตัว</strong><small>ผู้สร้างและสมาชิกที่เลือก</small></span></button>
            </div>
            <div className="booking-field booking-member-picker">
              <span><Users size={15} /> เพิ่มสมาชิก{invitedIds.length > 0 && ` · เลือกแล้ว ${invitedIds.length} คน`}</span>
              <div className="booking-member-search"><Search size={15} aria-hidden="true" /><input type="search" value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="ค้นหาชื่อสาวม้าหรือเทรนเนอร์" aria-label="ค้นหาสมาชิก" /></div>
              <ul className="booking-member-list" aria-label="รายชื่อสมาชิก">
                {filteredGuests.map((member) => {
                  const checked = invitedIds.includes(member.id);
                  return <li key={`${member.role}-${member.id}`}><label className={checked ? "is-selected" : ""}>
                    <input type="checkbox" checked={checked} onChange={() => toggleInvite(member.id)} />
                    {member.image_url ? <img src={toAbsoluteBotUrl(member.image_url)} alt="" loading="lazy" /> : <span className="booking-member-avatar" aria-hidden="true">{String(member.name || "?").slice(0, 1)}</span>}
                    <span className="booking-member-name">{member.name}</span>
                    <span className={`booking-member-role booking-member-role-${member.role}`}>{member.role === "trainer" ? "Trainer" : "Umamusume"}</span>
                  </label></li>;
                })}
                {filteredGuests.length === 0 && <li className="booking-member-empty">ไม่พบสมาชิกที่ตรงกับคำค้น</li>}
              </ul>
              <small>สมาชิกที่เลือกจะถูกแท็กในเธรดเมื่อห้องเปิด แล้วกดเข้าร่วมใน Lobby เอง</small>
            </div>
          </div>
        </>}

        <div className="booking-form-section">
          <div className="booking-section-heading"><div><h3>การตั้งค่าการแข่ง</h3><p>{isAdmin ? "Admin ปรับได้ทุกค่า" : type === "practice" ? "Trainer ปรับได้เฉพาะสภาพอากาศ, Fast Mode และ Mob Rookie" : "ค่าอื่นล็อกตาม preset"}</p></div></div>
          {type === "practice" && <label className="booking-field booking-weather-field"><span>สภาพอากาศ</span><select value={weather} onChange={(event) => setWeather(event.target.value)}>{weatherChoices.map((key) => <option key={key} value={key}>{WEATHER_LABELS[key]}</option>)}</select></label>}
          <label className="booking-midnight-option"><input type="checkbox" checked={fastMode} onChange={(event) => setFastMode(event.target.checked)} /> Fast Mode · แสดงผลทอยบอทแบบข้อความ</label>
          {type === "practice" && <div className="booking-mob-list">
            <label className="booking-field"><span>{isAdmin ? "ระดับ Mob (ตัวถัดไป / Rookie)" : "ระดับ Mob ทุกตัว"}</span><select value={mobLevel} onChange={(event) => updateMobLevel(Number(event.target.value))}>{Array.from({ length: 8 }, (_, i) => i + 1).map((level) => <option key={level} value={level}>Lv.{level}</option>)}</select></label>
            {rookieRosterAdded && <div className="booking-mob-roster-summary"><strong>Mob ครบ 8 ตัว</strong><span>ใช้ตัวละคร Rookie มาตรฐานทุกตัว · Lv.{mobLevel}</span></div>}
            {!rookieRosterAdded && mobs.length > 0 && <ul className="booking-member-list" aria-label="Mob ที่เลือก">{mobs.map((mob, index) => <li key={`${mob.key}-${index}`}><span className="booking-member-name">{mobName(mob.key)} · Lv.{mob.level}</span><button type="button" className="booking-clear-mobs" onClick={() => removeMobAt(index)}>นำออก</button></li>)}</ul>}
            <button type="button" className="booking-add-mob" onClick={addRookies} disabled={rookieRosterAdded}>
              {rookieRosterAdded ? <><Check size={16} /> เพิ่ม Rookie ครบ 8 ตัวแล้ว</> : <><Plus size={16} /> เพิ่ม Rookie ทั้ง 8 ตัว</>}
            </button>
            {isAdmin && <div className="booking-field"><span>Admin · เพิ่ม Mob ตัวใดก็ได้</span><select value={adminMobKey} onChange={(event) => setAdminMobKey(event.target.value)}><option value="">เลือก Mob</option>{(options?.mobs || []).map((mob) => <option key={mob.key} value={mob.key}>{mob.name}</option>)}</select><button type="button" className="booking-add-mob" onClick={addAdminMob} disabled={!adminMobKey}><Plus size={16} /> เพิ่ม Mob</button></div>}
            {mobs.length > 0 && <button type="button" className="booking-clear-mobs" onClick={() => setMobs([])}>นำ Mob ออกทั้งหมด</button>}
          </div>}
        </div>

        {type === "legend" && <div className="booking-form-section">
          <div className="booking-section-heading"><div><h3>Legend Race preset</h3><p>ค่าการแข่งกำหนดไว้ในไฟล์ preset ของบอต</p></div></div>
          <label className="booking-field"><span>เลือก Legend</span><select value={legendKey} onChange={(event) => setLegendKey(event.target.value)}>{(options?.legend_presets || []).map((preset) => <option key={preset.key} value={preset.key}>{preset.name}</option>)}</select></label>
          {selectedLegendPreset && <div className="booking-legend-preset-summary">
            <div className="booking-legend-profile">
              <img className="booking-legend-portrait" src={toAbsoluteBotUrl(selectedLegendPreset.image_url)} alt={selectedLegendPreset.name} />
              <div className="booking-legend-identity"><span>LEGEND RACER</span><strong>{selectedLegendPreset.name}</strong><small>{selectedLegendPreset.style} style · Lv.{selectedLegendPreset.legend_level}</small><small>{selectedLegendPreset.stage_name}</small></div>
            </div>
            <div className="booking-legend-details">
              <section className="booking-legend-info-section"><h4>Stats</h4><div className="booking-legend-stats">{Object.entries(selectedLegendPreset.stats || {}).map(([key, value]) => <div key={key} title={LEGEND_STAT_LABELS[key] || key} aria-label={`${LEGEND_STAT_LABELS[key] || key}: ${value}`}><img src={LEGEND_STAT_ICONS[key]} alt={LEGEND_STAT_LABELS[key] || key} /><strong>{value}</strong></div>)}</div></section>
              <section className="booking-legend-info-section"><h4>Aptitude ในสนามนี้</h4><div className="booking-legend-aptitudes">{(selectedLegendPreset.aptitudes || []).map((aptitude) => <div key={aptitude.key}><span>{APTITUDE_LABELS[aptitude.label] || aptitude.label}</span><img src={getGradeImage(aptitude.rank)} alt={`Rank ${aptitude.rank}`} /><small>{aptitude.rank}</small></div>)}</div></section>
              <section className="booking-legend-info-section booking-legend-skills-section"><h4>Skills ทั้งหมด</h4><div className="booking-legend-skills skill-loadout-list">{(selectedLegendPreset.skills || []).map((skill, index) => <button className="skill-loadout-item skill-loadout-item-button" type="button" key={skill.id} onClick={() => setSelectedSkill(skill)}><span className="skill-loadout-slot">{index + 1}</span><span className="skill-icon-box">{getSkillIcon(skill.icon)}</span><span className="skill-loadout-name">{skill.name}</span><span className="skill-loadout-cd">{skill.cost ?? 0}</span></button>)}</div></section>
            </div>
            <div className="booking-legend-preset-meta"><span><strong>Mob</strong>{selectedLegendPreset.mob_count || 8} ตัว · Lv.{selectedLegendPreset.mob_level}</span><span><strong>อากาศ</strong>{WEATHER_LABELS[selectedLegendPreset.weather] || selectedLegendPreset.weather}</span><span><strong>ผลการแข่ง</strong>{selectedLegendPreset.record_type === "official" ? "Official" : "Practice"}</span></div>
          </div>}
        </div>}

        {type === "debut" && <div className="booking-debut-lock"><Check size={18} /><div><strong>ค่ามาตรฐาน Debut</strong><span>สุ่มสภาพอากาศ · แข่งแบบ Official · Mob Lv.2 · ลงได้สัปดาห์ละ 1 ครั้ง</span></div></div>}

        {error && <p className="booking-form-error" role="alert">{error}</p>}
        <div className="booking-form-footer"><span>{stageName}{date ? ` · ${date}` : ""} · {atMidnight ? "24:00" : time} (เวลาไทย)</span><button className="booking-submit" type="submit" disabled={busy || !options}>{busy ? (isEditing ? "กำลังบันทึก…" : "กำลังสร้าง…") : (isEditing ? "บันทึกการแก้ไข" : "สร้างการจอง")}<ChevronRight size={18} /></button></div>
      </form>
      {confirmOpen && <BookingConfirmDialog summary={confirmSummary} busy={busy} error={error} onCancel={() => setConfirmOpen(false)} onConfirm={createConfirmed} isEditing={isEditing} />}
      {selectedSkill && createPortal(
        <div className="skill-loadout-detail-backdrop" onMouseDown={() => setSelectedSkill(null)}>
          <section className="skill-loadout-detail-modal" role="dialog" aria-modal="true" aria-labelledby="legend-skill-detail-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="skill-loadout-detail-close" aria-label="ปิดรายละเอียดสกิล" onClick={() => setSelectedSkill(null)}>×</button>
            <div className="skill-loadout-detail-heading">
              <div className="skill-icon-box">{getSkillIcon(selectedSkill.icon)}</div>
              <div><span>{selectedSkill.id}</span><h3 id="legend-skill-detail-title">{selectedSkill.name}</h3></div>
            </div>
            <div className="skill-loadout-detail-meta"><span>CD {selectedSkill.cooldown ?? 0}</span><span>Cost {selectedSkill.cost ?? 0}</span>{selectedSkill.target ? <span>{renderSkillText(selectedSkill.target)}</span> : null}</div>
            {selectedSkill.trigger ? <p><strong>เงื่อนไข:</strong> {renderSkillText(selectedSkill.trigger)}</p> : null}
            {selectedSkill.effects?.length > 0 && <div className="skill-loadout-detail-effects"><strong>ผลของสกิล</strong><ul>{selectedSkill.effects.map((effect, index) => <li key={`${selectedSkill.id}-${index}`}>{renderSkillText(describeRaceEffect(effect))}</li>)}</ul></div>}
          </section>
        </div>,
        document.body
      )}
    </section>
  );
}

export default function RoomBookingPage({ userId, accountRole, username }) {
  const [rooms, setRooms] = useState([]);
  const [view, setView] = useState("list");
  const [editingRoom, setEditingRoom] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await listRoomBookings(userId);
      setRooms(data.rooms || []);
      setIsAdmin(Boolean(data.viewer?.is_admin));
      setError("");
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useVisiblePolling(refresh, 60000);

  // Runs one room action (join / cancel / withdraw), then reloads the list.
  const runRoomAction = async (room, action) => {
    setBusyId(room.booking_id);
    setError("");
    try {
      await action(room.booking_id, userId);
      await refresh();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId("");
    }
  };
  const join = (room) => runRoomAction(room, joinRoomBooking);
  const cancel = (room) => runRoomAction(room, cancelRoomBooking);
  const withdraw = (room) => runRoomAction(room, withdrawRoomBooking);

  return (
    <div className="room-booking-page">
      {view === "create" ? <CreateBooking key={editingRoom?.booking_id || "new"} userId={userId} accountRole={accountRole} isAdmin={isAdmin} editing={editingRoom} onBack={() => { setEditingRoom(null); setView("list"); }} onCreated={async () => { await refresh(); setEditingRoom(null); setView("list"); }} /> : <>
        <header className="room-booking-header">
          <div className="room-booking-title-wrap"><span className="room-booking-emblem"><CalendarClock size={25} /></span><div><span className="booking-eyebrow">TRACEN · ห้องแข่งขัน</span><h2>ห้องแข่งขัน</h2><p>ตารางห้องนัดหมายและห้องที่กำลังเปิดใน Discord</p></div></div>
          <div className="room-booking-header-actions"><button className="booking-refresh" type="button" onClick={refresh} aria-label="รีเฟรชรายการ"><RefreshCw size={17} /></button>{(isAdmin || accountRole === "trainer") && <button className="booking-create-button" type="button" onClick={() => setView("create")}><Plus size={18} /> สร้างห้อง</button>}</div>
        </header>
        <div className="room-booking-summary"><span><i /> แสดงเวลาไทย (UTC+7)</span><span>{rooms.length} ห้องในรายการ</span>{username && <span>เข้าสู่ระบบในชื่อ {username}</span>}</div>
        {error && <div className="booking-error-banner" role="alert">{error}</div>}
        {loading ? <div className="booking-loading">กำลังโหลดรายการห้อง…</div> : rooms.length ? <div className="booking-room-list">{rooms.map((room) => <RoomCard key={room.booking_id} room={room} userId={userId} isAdmin={isAdmin} onJoin={join} onEdit={(target) => { setEditingRoom(target); setView("create"); }} onCancel={cancel} onWithdraw={withdraw} busyId={busyId} />)}</div> : <div className="booking-empty"><span><CalendarClock size={28} /></span><h3>ยังไม่มีห้องที่กำลังเปิดจอง</h3><p>{accountRole === "trainer" ? "สร้างห้องใหม่ แล้วกำหนดเวลาที่ต้องการให้เปิดใน Discord" : "เมื่อ Trainer เปิดห้องใหม่ รายการจะแสดงที่นี่"}</p>{(isAdmin || accountRole === "trainer") && <button type="button" onClick={() => setView("create")}><Plus size={17} /> สร้างห้องแรก</button>}</div>}
      </>}
    </div>
  );
}
