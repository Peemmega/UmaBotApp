import { useEffect, useRef, useState } from "react";
import { Dialog } from "../ui";
import ProfileStatsSheet from "../ProfileStatsSheet";
import SkillLoadoutPanel from "../SkillLoadoutPanel";
import ZonePanel from "../ZonePanel";
import { FANS_ICON, getAvailableTrainees, inviteTrainee, renameTeam } from "../../api/teamApi";
import { aptitudeIcons } from "../../data/aptitudeIcons";
import { TEAM_RANKS, rankIcon, rankMin, teamRank } from "../../data/teamRank";
import { toAbsoluteBotUrl } from "../../utils/avatar";
import MemberRaceStats from "./MemberRaceStats";
import { avatarUrl, c, fmt, onAvatarError } from "./shared";
import "../../styles/dashboard.css";
import "../../styles/profilePage.css";

const CONFETTI_COLORS = ["var(--uma-primary)", "var(--uma-pink)", "var(--uma-gold)", "var(--uma-sky)", "#65b846"];
const CONFETTI = Array.from({ length: 40 }, (_, i) => ({
  left: "50%", top: "30%", background: CONFETTI_COLORS[i % 5],
  "--dx": `${((i * 97) % 481) - 240}px`, "--dy": `${((i * 53) % 401) - 170}px`, "--spin": `${((i * 211) % 1441) - 720}deg`,
}));

const Body = ({ children }) => <div className={c("dialog-body")}>{children}</div>;

export function RankDialog({ totalFans, theme, onClose }) {
  const current = teamRank(totalFans);
  const row = useRef(null);
  useEffect(() => { row.current?.scrollIntoView({ block: "center" }); }, []);

  return (
    <Dialog title="เกณฑ์ Team Rank" description={`แฟนคลับรวมของทีม ${fmt(totalFans)} fans · ตอนนี้ Rank ${current.label}`} onClose={onClose} profileType={theme} className="team-page team-dialog tm-fx-enter">
      <div className={c("confetti-layer")} aria-hidden="true">{CONFETTI.map((style, i) => <i key={i} className={c("fx-confetti")} style={style} />)}</div>
      <Body>
        <div className={c("rank-list")}>
          {TEAM_RANKS.map((label, i) => {
            const min = rankMin(i);
            const max = rankMin(i + 1);
            return (
              <div key={label} ref={i === current.index ? row : null} className={c("rank-row", i === current.index && "current", i < current.index && "reached")}>
                <img src={rankIcon(i)} alt="" />
                <div><b>Rank {label}</b><small>{i === current.index ? "Rank ปัจจุบัน" : i < current.index ? "ผ่านแล้ว" : `อีก ${fmt(min - totalFans)} fans`}</small></div>
                <div className={c("req")}>{max ? `${fmt(min)} – ${fmt(max - 1)}` : `${fmt(min)}+`}<small>fans</small></div>
              </div>
            );
          })}
        </div>
      </Body>
    </Dialog>
  );
}

export function RenameDialog({ trainerId, name, theme, onClose, onSaved }) {
  const [value, setValue] = useState(name);
  const [state, setState] = useState({ busy: false, error: "" });
  const save = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: "" });
    try {
      const data = await renameTeam(trainerId, value);
      onSaved(data.team_name);
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  };

  return (
    <Dialog title="ชื่อทีม" description="ไม่เกิน 40 ตัวอักษร เว้นว่างเพื่อใช้ชื่อเริ่มต้น" onClose={onClose} closeDisabled={state.busy} profileType={theme} className="team-page team-dialog team-dialog-small">
      <Body>
        <form className={c("rename-form")} onSubmit={save}>
          <input value={value} onChange={(event) => setValue(event.target.value)} maxLength={40} aria-label="ชื่อทีม" placeholder="ชื่อทีม" />
          <button type="submit" className={c("primary")} disabled={state.busy}>{state.busy ? "กำลังบันทึก..." : "บันทึก"}</button>
        </form>
        {state.error ? <p className={c("error")} role="alert">{state.error}</p> : null}
      </Body>
    </Dialog>
  );
}

export function InviteDialog({ trainerId, theme, onClose, onInvited }) {
  const [list, setList] = useState({ status: "loading", trainees: [] });
  const [search, setSearch] = useState("");
  const [state, setState] = useState({ busy: "", error: "" });

  useEffect(() => {
    const controller = new AbortController();
    getAvailableTrainees(trainerId, controller.signal)
      .then((data) => setList({ status: "ready", trainees: data.trainees || [] }))
      .catch((error) => { if (error.name !== "AbortError") setList({ status: "error", trainees: [] }); });
    return () => controller.abort();
  }, [trainerId]);

  const invite = async (trainee) => {
    setState({ busy: trainee.user_id, error: "" });
    try {
      await inviteTrainee(trainerId, trainee.user_id);
      onInvited(trainee);
    } catch (error) {
      setState({ busy: "", error: error.message });
    }
  };
  const shown = list.trainees.filter((t) => (t.username || "").toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  return (
    <Dialog title="เชิญเข้าทีม" description={list.status === "ready" ? `สาวม้าที่ยังไม่มีทีม ${list.trainees.length} คน` : "เลือกสาวม้าที่ยังไม่มีทีม"} onClose={onClose} closeDisabled={Boolean(state.busy)} profileType={theme} className="team-page team-dialog">
      <Body>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาชื่อสาวม้า..." aria-label="ค้นหาชื่อสาวม้า" />
        {state.error ? <p className={c("error")} role="alert">{state.error}</p> : null}
        {shown.length ? (
          <div className={c("invite-grid")}>
            {shown.map((trainee, index) => (
              <article key={trainee.user_id} className={c("invite-card")} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
                <div className={c("invite-cover")} aria-hidden="true" />
                <div className={c("invite-portrait")}><img src={avatarUrl(trainee.image_url)} alt="" loading="lazy" onError={onAvatarError} /></div>
                <b title={trainee.username}>{trainee.username}</b>
                <span className={c("invite-fans")}><img src={FANS_ICON} alt="แฟนคลับ" />{fmt(trainee.fans)}</span>
                <button type="button" className={c("primary invite-button")} onClick={() => invite(trainee)} disabled={Boolean(state.busy)}>
                  {state.busy === trainee.user_id ? "กำลังส่ง..." : "+ เชิญเข้าทีม"}
                </button>
              </article>
            ))}
          </div>
        ) : <p className={c("empty")}>{list.status === "loading" ? "กำลังโหลด..." : list.status === "error" ? "โหลดรายชื่อไม่สำเร็จ" : "ไม่มีสาวม้าที่พร้อมให้เชิญ"}</p>}
      </Body>
    </Dialog>
  );
}

/* Full member data, for the team's trainer only. Stats, loadout and zone reuse the profile panels. */
export function MemberDialog({ member, theme, onClose, onOpenProfile }) {
  const player = member.player && {
    ...member.player,
    zone: { ...member.player.zone, image_url: toAbsoluteBotUrl(member.player.zone?.image_url) },
  };

  return (
    <Dialog title={member.username} description={`แฟนคลับ ${fmt(member.fans)}`} onClose={onClose} profileType={theme} className="team-page team-dialog team-dialog-wide tm-fx-enter">
      <div className={`${c("dialog-body member-body")} profile-redesign`}>
        <div className={c("row")}>
          <div className={c("avatar")}><img src={avatarUrl(member.image_url)} alt="" onError={onAvatarError} /></div>
          <span className={c("spacer")} />
          <button type="button" onClick={() => onOpenProfile(member)}>ดูโปรไฟล์เต็ม</button>
        </div>
        {player ? (
          <>
            <ProfileStatsSheet player={player} kicker="แผ่นข้อมูลสมาชิก" aptitudeIcons={aptitudeIcons} onToggleEdit={null} />
            <div className={c("dgrid even")}>
              <SkillLoadoutPanel userId={member.user_id} username={member.username} player={player} readOnly />
              <ZonePanel userId={member.user_id} player={player} readOnly />
            </div>
          </>
        ) : <p className={c("empty")}>โหลดค่าสถานะไม่สำเร็จ</p>}
        <MemberRaceStats userId={member.user_id} />
      </div>
    </Dialog>
  );
}
