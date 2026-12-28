import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarDays, ChevronRight, ChevronsLeft, ChevronsRight, Home, Newspaper, Trophy, Flag, GraduationCap } from "lucide-react";
import { Reveal } from "../../components/ui";
import { StaggerContainer, StaggerItem } from "../../components/AnimatedStagger";
import { BOT_API_BASE } from "../../api/playerApi";
import NewsListingCard from "../../components/NewsListingCard";
import CommuSystemSection from "../../components/CommuSystemSection";
import HallOfFameSection from "../../components/HallOfFameSection";
import { getNewsKind } from "../../utils/newsItems";
import homeLogo from "../../assets/bg/UMANF_Logo.webp";
import homeHeroImage from "../../assets/bg/Home_Image.webp";
import "../../styles/homePage.css";
import "../../styles/homeRedesign.css";

function bangkokDateKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function bangkokMonthKey(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}`;
}

function formatBangkokMonth(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)));
}

function parseBangkokDate(value, time = "00:00") {
  if (!value) return null;
  let dateValue = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) dateValue = `${dateValue}T${time || "00:00"}`;
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(dateValue)) dateValue += "+07:00";
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getEventStart(item) {
  return parseBangkokDate(
    item.start_at || item.starts_at || item.datetime || item.date,
    item.time || "00:00"
  );
}

function getEventEnd(item, start) {
  const end = parseBangkokDate(
    item.end_at || item.ends_at || item.end_datetime || item.end_date,
    item.end_time || "23:59:59"
  );
  return end || parseBangkokDate(bangkokDateKey(start), "23:59:59");
}

function formatNextUp(date) {
  return new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

const NAV_SECTIONS = [
  { id: "home-top", label: "หน้าแรก", Icon: Home },
  { id: "home-events", label: "ข่าวสาร", Icon: Newspaper },
  { id: "race-system", label: "ระบบการแข่ง", Icon: Flag },
  { id: "hall-of-fame", label: "หอเกียรติยศ", Icon: Trophy },
];

function SectionDots() {
  const [active, setActive] = useState(NAV_SECTIONS[0].id);
  useEffect(() => {
    const visible = new Map();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0));
      const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) setActive(best[0]);
    }, { rootMargin: "-30% 0px -30% 0px", threshold: [0, 0.1, 0.3, 0.6, 1] });
    NAV_SECTIONS.forEach(({ id }) => { const node = document.getElementById(id); if (node) observer.observe(node); });
    return () => observer.disconnect();
  }, []);
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return createPortal(
    <nav className="home-dotnav" aria-label="นำทางในหน้าแรก">
      {NAV_SECTIONS.map(({ id, label, Icon }) => <button type="button" key={id} className={active === id ? "is-active" : ""} aria-label={label} aria-current={active === id ? "true" : undefined} onClick={() => go(id)}>
        <span className="home-dotnav-gem"><Icon size={15} /></span>
        <span className="home-dotnav-label">{label}</span>
      </button>)}
    </nav>,
    document.body
  );
}

const NEWS_FILTERS = [["all", "ข่าวทั้งหมด"], ["event", "กิจกรรม"], ["race", "การแข่ง"], ["patch", "แพตช์โน้ต"]];

export default function HomePage({ username, onNavigate, onOpenNews, onOpenCharacter }) {
  useEffect(() => {
    if (window.location.hash !== "#race-system") return;
    const frame = requestAnimationFrame(() => document.getElementById("race-system")?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);
  const [items, setItems] = useState([]);
  const [activeMonthEvent, setActiveMonthEvent] = useState(0);
  const [carouselDirection, setCarouselDirection] = useState(1);
  const [activeNewsFilter, setActiveNewsFilter] = useState("all");
  const [carouselPaused, setCarouselPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const currentMonth = bangkokMonthKey(new Date());

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BOT_API_BASE}/news`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : [])
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((error) => { if (error.name !== "AbortError") console.error(error); });
    return () => controller.abort();
  }, []);

  const thisMonthEvents = useMemo(() => {
    return items
      .filter((item) => getNewsKind(item) === "event" && String(item.date || "").startsWith(currentMonth))
      .map((item) => {
        const start = getEventStart(item);
        return { item, start };
      })
      .filter(({ start }) => start)
      .sort((a, b) => a.start - b.start)
      .slice(0, 6);
  }, [items, currentMonth]);

  const filteredHomeItems = useMemo(() => {
    const now = new Date();
    const eligibleItems = items
      .map((item) => {
        const kind = getNewsKind(item);
        const start = getEventStart(item);
        const end = start ? getEventEnd(item, start) : null;
        return { item, kind, start, end };
      })
      .filter(({ kind, start, end }) => {
        if (activeNewsFilter !== "all" && kind !== activeNewsFilter) return false;
        if (kind === "event" || kind === "race") return start && end && end >= now;
        return true;
      });

    return eligibleItems
      .sort((a, b) => {
        const aIsSchedule = a.kind === "event" || a.kind === "race";
        const bIsSchedule = b.kind === "event" || b.kind === "race";
        if (aIsSchedule !== bIsSchedule) return aIsSchedule ? -1 : 1;
        if (aIsSchedule) {
          const aIsOngoing = a.start <= now;
          const bIsOngoing = b.start <= now;
          if (aIsOngoing !== bIsOngoing) return aIsOngoing ? -1 : 1;
          return aIsOngoing ? a.end - b.end : a.start - b.start;
        }
        return (b.start?.getTime() || 0) - (a.start?.getTime() || 0);
      })
      .slice(0, 6);
  }, [items, activeNewsFilter]);

  const upcomingSchedule = useMemo(() => {
    const now = new Date();
    return items
      .map((item) => {
        const kind = getNewsKind(item);
        const start = getEventStart(item);
        const end = start ? getEventEnd(item, start) : null;
        return { item, kind, start, end };
      })
      .filter(({ kind, start, end }) => (kind === "event" || kind === "race") && start && end && end >= now)
      .sort((a, b) => a.start - b.start);
  }, [items]);
  const nextUp = upcomingSchedule[0];

  const activeMonthEventIndex = thisMonthEvents.length
    ? activeMonthEvent % thisMonthEvents.length
    : 0;
  const activeMonthEventItem = thisMonthEvents[activeMonthEventIndex];

  const changeMonthEvent = (direction) => {
    if (thisMonthEvents.length < 2) return;
    setCarouselDirection(direction);
    setActiveMonthEvent((index) => (index + direction + thisMonthEvents.length) % thisMonthEvents.length);
  };

  // Auto-advance the monthly carousel; pauses on hover/focus and for reduced motion.
  useEffect(() => {
    if (prefersReducedMotion || carouselPaused || thisMonthEvents.length < 2) return undefined;
    const total = thisMonthEvents.length;
    const timer = setTimeout(() => {
      setCarouselDirection(1);
      setActiveMonthEvent((index) => (index + 1) % total);
    }, 6500);
    return () => clearTimeout(timer);
  }, [activeMonthEvent, carouselPaused, prefersReducedMotion, thisMonthEvents.length]);

  return (
    <main className="home-page">
      <SectionDots />
      <section className="home-hero" id="home-top" aria-labelledby="home-title">
        <div className="home-hero-shade" role="img" aria-label="กลุ่มนักเรียนสาวหูม้าวิ่งในสนามโรงเรียน" style={{ "--home-hero-image": `url("${homeHeroImage}")` }} />
        <div className="home-hero-orbs" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <h1 id="home-title" className="home-hero-logo">
              <img src={homeLogo} alt="Umamusume New Frontier" width="1100" height="324" />
              <span className="home-hero-ribbon">ยินดีต้อนรับสู่ Twinkle Series</span>
            </h1>
            <p className="home-hero-greeting">{username ? `สวัสดี ${username} พร้อมออกวิ่งไปกับเพื่อน ๆ แล้วหรือยัง?` : "พร้อมออกวิ่งไปกับเพื่อน ๆ แล้วหรือยัง?"}<br />ติดตามกิจกรรมและเตรียมตัวลงสนามได้ที่นี่</p>
            {nextUp && <motion.button
              type="button"
              className="home-nextup"
              onClick={() => onOpenNews(nextUp.item)}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="home-nextup-pulse" />
              <span className="home-nextup-label">ถัดไป · {nextUp.kind === "race" ? "การแข่ง" : "กิจกรรม"}</span>
              <strong>{nextUp.item.name || nextUp.item.title || nextUp.item.id}</strong>
              <span className="home-nextup-time"><CalendarDays size={13} /> {formatNextUp(nextUp.start)}</span>
              <ChevronRight size={15} />
            </motion.button>}
          </div>
            <div className="home-hero-actions">
              <button type="button" className="home-cta is-orange" onClick={() => onNavigate("training")}>
                <GraduationCap size={22} /><span><small>เริ่มฝึกสอน</small><b>START</b></span>
              </button>
              <button type="button" className="home-cta is-purple" onClick={() => onNavigate("profile")}>
                <Trophy size={22} /><span><small>ดูข้อมูลของคุณ</small><b>PROFILE</b></span>
              </button>
              <button type="button" className="home-cta is-pink" onClick={() => onNavigate("news")}>
                <Newspaper size={22} /><span><small>ติดตามข่าวสาร</small><b>NEWS</b></span>
              </button>
            </div>
        </div>
      </section>

      <section className="home-events" id="home-events" aria-labelledby="home-events-title">
        <Reveal as="header" className="home-section-heading">
          <h2 id="home-events-title"><span className="home-title-gem">✦</span> NEWS &amp; EVENT <span className="home-title-gem">✦</span></h2>
          <p>ข่าวสาร &amp; กิจกรรม</p>
        </Reveal>

        <div className="home-events-layout">
          <section className="home-month-panel" aria-labelledby="home-month-title">
            <header className="home-month-heading">
              <div>
                <span className="home-month-kicker"><CalendarDays size={14} /> กิจกรรมประจำเดือน</span>
                <h3 id="home-month-title">{formatBangkokMonth(currentMonth)}</h3>
              </div>
              <span className="home-month-count">{thisMonthEvents.length} รายการ</span>
            </header>
            {activeMonthEventItem ? <div className="home-month-carousel" aria-label="กิจกรรมประจำเดือน" onMouseEnter={() => setCarouselPaused(true)} onMouseLeave={() => setCarouselPaused(false)} onFocus={() => setCarouselPaused(true)} onBlur={() => setCarouselPaused(false)}>
              <AnimatePresence mode="wait" initial={false} custom={carouselDirection}>
                <motion.div
                  className="home-month-slide"
                  key={`${activeMonthEventItem.item.id}-${activeMonthEventItem.item.date}-${activeMonthEventItem.item.time}`}
                  custom={carouselDirection}
                  initial={{ opacity: 0, x: prefersReducedMotion ? 0 : carouselDirection * 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: prefersReducedMotion ? 0 : carouselDirection * -20 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: "easeOut" }}
                  aria-live="polite"
                >
                  <NewsListingCard item={activeMonthEventItem.item} onDetails={onOpenNews} dateOnly />
                </motion.div>
              </AnimatePresence>
              {thisMonthEvents.length > 1 && !prefersReducedMotion && <div className="home-month-progress" aria-hidden="true"><span key={`${activeMonthEventIndex}-${carouselPaused}`} className={carouselPaused ? "is-paused" : ""} /></div>}
              <button type="button" className="home-month-arrow is-prev" aria-label="กิจกรรมก่อนหน้า" onClick={() => changeMonthEvent(-1)} disabled={thisMonthEvents.length < 2}><ChevronsLeft size={26} aria-hidden="true" /></button>
              <button type="button" className="home-month-arrow is-next" aria-label="กิจกรรมถัดไป" onClick={() => changeMonthEvent(1)} disabled={thisMonthEvents.length < 2}><ChevronsRight size={26} aria-hidden="true" /></button>
              <div className="home-month-dots" aria-label="เลือกกิจกรรม">
                {thisMonthEvents.map(({ item }, index) => <button type="button" key={`${item.id}-${index}`} className={index === activeMonthEventIndex ? "is-active" : ""} aria-label={`กิจกรรมที่ ${index + 1}`} aria-pressed={index === activeMonthEventIndex} onClick={() => { setCarouselDirection(index > activeMonthEventIndex ? 1 : -1); setActiveMonthEvent(index); }}><span /></button>)}
              </div>
            </div> : <p className="home-month-empty">เดือนนี้ยังไม่มี Event</p>}
            {/* <button type="button" className="home-month-more" onClick={() => onNavigate("news")}>ดู Event ทั้งเดือน <ChevronRight size={15} /></button> */}
          </section>

          <section className="home-upcoming-panel" aria-label="กิจกรรมและการแข่งขันที่กำลังมาถึง">
            <nav className="home-news-filters" aria-label="กรองข่าวสาร">
              {NEWS_FILTERS.map(([filter, label]) => <button
                type="button"
                key={filter}
                className={activeNewsFilter === filter ? "is-active" : ""}
                aria-pressed={activeNewsFilter === filter}
                onClick={() => setActiveNewsFilter(filter)}
              >
                {activeNewsFilter === filter && <motion.span className="home-filter-pill" layoutId="home-filter-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="home-filter-label">{label}</span>
              </button>)}
            </nav>
            {filteredHomeItems.length ? <StaggerContainer className={`home-event-grid${filteredHomeItems.length > 3 ? " is-filling" : ""}`}>
              {filteredHomeItems.map(({ item }) => <StaggerItem className="home-event-item" key={`${item.id}-${item.date}-${item.time}`}><NewsListingCard item={item} compact onDetails={onOpenNews} dateOnly /></StaggerItem>)}
            </StaggerContainer> : <Reveal className="home-empty-events"><Trophy size={22} /><span>ยังไม่มีรายการในหมวดนี้</span></Reveal>}
          </section>

          <button type="button" className="home-view-all" onClick={() => onNavigate("news")}>ดูข่าวทั้งหมด</button>
        </div>
      </section>

      <CommuSystemSection onNavigate={onNavigate} />
      <HallOfFameSection onOpenProfile={onOpenCharacter} />
    </main>
  );
}
