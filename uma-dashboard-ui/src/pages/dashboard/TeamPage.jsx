import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import RaceHistoryDetailModal from "../../components/RaceHistoryDetailModal";
import Toast from "../../components/Toast";
import Reveal from "../../components/ui/Reveal";
import TeamHero from "../../components/team/TeamHero";
import TeamRoster from "../../components/team/TeamRoster";
import { WinsCarousel, WinsHistory } from "../../components/team/TeamWins";
import { InviteDialog, MemberDialog, RankDialog, RenameDialog } from "../../components/team/TeamDialogs";
import { avatarUrl, c, onAvatarError } from "../../components/team/shared";
import useSlidingPill from "../../hooks/useSlidingPill";
import { getMember, getTeam, getTrainerPreset, readMemberWins } from "../../api/teamApi";
import "../../styles/teamPage.css";
import "../../styles/teamPageExtra.css";

const TABS = [["team-staff", "ทีมงาน"], ["team-members", "สมาชิก"], ["team-wins", "ชัยชนะ"]];
const readWinsPage = () => {
  const match = window.location.hash.match(/^#wins(?:\/(\d+))?$/);
  return match ? Number(match[1]) || 1 : 0;
};

const Message = ({ children }) => (
  <div className="team-page team-layout">
    <section className={c("sheet-card")}><div className={c("sheet-body")} role="status">{children}</div></section>
  </div>
);

/* `access` comes from useTeamAccess. The team's trainer sees member details; teammates do not. */
export default function TeamPage({ userId, role, access, onOpenTraineeProfile }) {
  const { trainerId, checking } = access;
  const isOwner = role === "trainer" && trainerId === String(userId);
  const [team, setTeam] = useState({ status: "loading" });
  const [wins, setWins] = useState({ status: "loading", rows: [] });
  const [winsPage, setWinsPage] = useState(readWinsPage);
  const [dialog, setDialog] = useState(null); // "rank" | "rename" | "invite" | member
  const [openRace, setOpenRace] = useState(null);
  const [toast, setToast] = useState("");
  const [tab, setTab] = useState(TABS[0][0]);
  const nav = useRef(null);

  useEffect(() => {
    if (!trainerId) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    const teamRequest = getTeam(trainerId, signal);
    Promise.all([teamRequest, getTrainerPreset(trainerId, signal).catch(() => ({}))])
      .then(async ([data, preset]) => {
        let members = data.members || [];
        // only the trainer loads stats; ids come from the team response because /player creates unknown rows
        if (isOwner) {
          members = await Promise.all(members.map((m) => getMember(m.user_id, signal).then((player) => ({ ...m, player })).catch(() => m)));
        }
        if (!signal.aborted) setTeam({ status: "ready", members, fans: data.fans || 0, name: data.team_name || "", trainer: preset.profile || {} });
      })
      .catch((error) => { if (error.name !== "AbortError") setTeam({ status: "error", message: error.message }); });
    teamRequest
      .then((data) => readMemberWins((data.members || []).map((m) => m.user_id), signal))
      .then((rows) => setWins({ status: "ready", rows }))
      .catch((error) => { if (error.name !== "AbortError") setWins({ status: "error", rows: [] }); });
    return () => controller.abort();
  }, [trainerId, isOwner]);

  // #wins/2 keeps the browser back button and reload working on the history view
  useEffect(() => {
    const onHash = () => { setWinsPage(readWinsPage()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const ready = team.status === "ready";
  const onTeamView = ready && !winsPage;
  const getNav = useCallback(() => nav.current, []);
  useSlidingPill(getNav, "tm-is-active", onTeamView);

  useEffect(() => {
    if (!onTeamView) return undefined;
    const onScroll = () => {
      let current = TABS[0][0];
      TABS.forEach(([id]) => { if (document.getElementById(id)?.getBoundingClientRect().top < window.innerHeight * 0.4) current = id; });
      if (window.scrollY > 0 && window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 2) current = TABS[TABS.length - 1][0];
      setTab(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [onTeamView]);

  if (checking) return <Message>กำลังตรวจสอบทีม...</Message>;
  if (!trainerId) return <Message>ยังไม่มีทีม เมื่อตอบรับคำเชิญจากเทรนเนอร์แล้วจะเปิดหน้านี้ได้</Message>;
  if (team.status === "error") return <Message>{team.message || "โหลดข้อมูลทีมไม่สำเร็จ"}</Message>;
  if (!ready) return <Message>กำลังโหลดทีม...</Message>;

  // a trainer without a saved preset is still named by the membership lookup
  const trainerName = team.trainer.name || access.trainer?.username || "เทรนเนอร์";
  const teamName = team.name || `ทีมของ ${trainerName}`;
  const memberOf = (id) => team.members.find((m) => String(m.user_id) === String(id));
  const openWins = () => { window.location.hash = "#wins"; };
  const close = () => setDialog(null);
  const goTo = (id) => { setTab(id); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <div className="team-page team-layout">
      {winsPage ? (
        <WinsHistory
          wins={wins.rows}
          memberOf={memberOf}
          page={winsPage}
          onPage={(page) => { window.location.hash = `#wins/${page}`; }}
          onBack={() => { window.location.hash = ""; }}
          onOpenRace={setOpenRace}
        />
      ) : (
        <>
          <TeamHero
            name={teamName}
            memberCount={team.members.length}
            totalFans={team.fans}
            wins={wins.rows}
            onOpenRank={() => setDialog("rank")}
            onRename={isOwner ? () => setDialog("rename") : null}
            onOpenWins={openWins}
          />

          <nav className={c("section-nav")} aria-label="ส่วนต่าง ๆ ของหน้าทีม" ref={nav}>
            {TABS.map(([id, label]) => <button type="button" key={id} className={tab === id ? c("is-active") : ""} onClick={() => goTo(id)}>{label}</button>)}
          </nav>

          <Reveal as="section" className={c("sheet-card")} id="team-staff">
            <div className={c("title-banner")}><h2>ทีมงาน Trainer</h2></div>
            <div className={c("sheet-body")}>
              <div className={c("staff-grid")}>
                <div className={c("staff owner")}>
                  <div className={c("avatar")}><img src={avatarUrl(team.trainer.image_url || access.trainer?.image_url)} alt="" onError={onAvatarError} /></div>
                  <div className={c("info")}><b>{trainerName}</b><span className={c("role-badge")}>เจ้าของทีม</span></div>
                </div>
              </div>
            </div>
          </Reveal>

          <TeamRoster members={team.members} onOpenMember={isOwner ? setDialog : null} onInvite={isOwner ? () => setDialog("invite") : null} />
          <WinsCarousel wins={wins.rows} status={wins.status} memberOf={memberOf} onOpenHistory={openWins} onOpenRace={setOpenRace} />
        </>
      )}

      {dialog === "rank" ? <RankDialog totalFans={team.fans} theme={role} onClose={close} /> : null}
      {dialog === "rename" ? <RenameDialog trainerId={trainerId} name={team.name} theme={role} onClose={close} onSaved={(name) => { setTeam((current) => ({ ...current, name })); close(); }} /> : null}
      {dialog === "invite" ? <InviteDialog trainerId={trainerId} theme={role} onClose={close} onInvited={(trainee) => { close(); setToast(`ส่งคำเชิญให้ ${trainee.username} แล้ว`); }} /> : null}
      {dialog?.user_id ? <MemberDialog member={dialog} theme={role} onClose={close} onOpenProfile={(member) => { close(); onOpenTraineeProfile(member); }} /> : null}
      {openRace ? createPortal(
        <div className={`profile-theme-${role} profile-theme-portal`}>
          <RaceHistoryDetailModal raceId={openRace.race_id} fallback={openRace} onClose={() => setOpenRace(null)} />
        </div>,
        document.body
      ) : null}
      {toast ? <Toast message={toast} onClose={() => setToast("")} /> : null}
    </div>
  );
}
