import { useEffect, useMemo, useState } from "react";
import { Users } from "lucide-react";
import { Badge, Dialog, GameCard, Pagination, Reveal, SearchInput, SectionHeader } from "../../components/ui";
import { FANS_ICON, getTeams } from "../../api/teamApi";
import { rankIcon, teamRank } from "../../data/teamRank";
import { DEFAULT_AVATAR_URL, toAbsoluteBotUrl } from "../../utils/avatar";
import "../../styles/teamsPage.css";

const PAGE_SIZE = 9;
const STACK = 5;
const SORTS = {
  fans: (a, b) => b.fans - a.fans,
  members: (a, b) => b.members.length - a.members.length,
  name: (a, b) => a.name.localeCompare(b.name),
};

const fmt = (value) => Number(value || 0).toLocaleString();

function Avatar({ url, name }) {
  return (
    <img
      src={toAbsoluteBotUrl(url) || DEFAULT_AVATAR_URL}
      alt={name}
      title={name}
      loading="lazy"
      onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_AVATAR_URL; }}
    />
  );
}

function TeamDialog({ team, theme, onClose }) {
  return (
    <Dialog title={team.name} description={`เทรนเนอร์ ${team.trainer_name}`} onClose={onClose} profileType={theme} className="teams-dialog">
      <ul className="teams-roster">
        {team.members.map((member) => (
          <li key={member.user_id}>
            <Avatar url={member.image_url} name={member.username} />
            <strong>{member.username}</strong>
            <span><img src={FANS_ICON} alt="แฟนคลับ" />{fmt(member.fans)}</span>
          </li>
        ))}
      </ul>
      {team.members.length ? null : <p className="teams-empty">ยังไม่มีสมาชิก</p>}
    </Dialog>
  );
}

/* Public directory of trainer teams: names, pictures and fans only. */
export default function TeamsPage({ theme }) {
  const [state, setState] = useState({ status: "loading", teams: [] });
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("fans");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getTeams(controller.signal)
      .then((data) => setState({
        status: "ready",
        teams: (data.teams || []).map((team) => ({ ...team, name: team.team_name || `ทีมของ ${team.trainer_name}` })),
      }))
      .catch((error) => { if (error.name !== "AbortError") setState({ status: "error", teams: [] }); });
    return () => controller.abort();
  }, []);

  const shown = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return state.teams
      .filter((team) => [team.name, team.trainer_name, ...team.members.map((m) => m.username)].some((text) => String(text || "").toLocaleLowerCase().includes(query)))
      .sort(SORTS[sort]);
  }, [state.teams, search, sort]);

  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const message = state.status === "loading" ? "กำลังโหลดรายชื่อทีม..."
    : state.status === "error" ? "โหลดรายชื่อทีมไม่สำเร็จ"
      : !state.teams.length ? "ยังไม่มีทีม" : !shown.length ? "ไม่พบทีมที่ตรงกับการค้นหา" : "";

  return (
    <section className="teams-page">
      <GameCard className="page-control-card teams-control">
        <SectionHeader kicker="ทำเนียบทีม" title="รายชื่อทีมทั้งหมด" action={<Badge>{state.teams.length} ทีม</Badge>} />
        <div className="teams-toolbar">
          <SearchInput value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="ค้นหาชื่อทีม เทรนเนอร์ หรือสาวม้า..." />
          <label>
            เรียงตาม
            <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
              <option value="fans">แฟนคลับ</option>
              <option value="members">จำนวนสมาชิก</option>
              <option value="name">ชื่อทีม</option>
            </select>
          </label>
        </div>
      </GameCard>

      {message ? <p className="teams-empty" role="status">{message}</p> : (
        <div className="teams-grid">
          {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((team, index) => {
            const rank = teamRank(team.fans);
            return (
              <Reveal as="article" key={team.trainer_user_id} delay={(index % 3) * 0.05} className="teams-card">
                <button type="button" onClick={() => setSelected(team)} aria-label={`ดูสมาชิกของ ${team.name}`}>
                  <span className="teams-card-cover" aria-hidden="true" />
                  <img className="teams-card-rank" src={rankIcon(rank.index)} alt={`Team Rank ${rank.label}`} />
                  <span className="teams-card-trainer"><Avatar url={team.trainer_image_url} name={team.trainer_name} /></span>
                  <strong className="teams-card-name">{team.name}</strong>
                  <span className="teams-card-owner">เทรนเนอร์ {team.trainer_name}</span>
                  <span className="teams-card-stats">
                    <span><Users size={16} aria-hidden="true" />{team.members.length} คน</span>
                    <span><img src={FANS_ICON} alt="แฟนคลับ" />{fmt(team.fans)}</span>
                  </span>
                  <span className="teams-card-members">
                    {team.members.slice(0, STACK).map((member) => <Avatar key={member.user_id} url={member.image_url} name={member.username} />)}
                    {team.members.length > STACK ? <b>+{team.members.length - STACK}</b> : null}
                    {team.members.length ? null : <em>ยังไม่มีสมาชิก</em>}
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>
      )}
      <Pagination page={current} pageCount={pageCount} onPageChange={setPage} label="รายชื่อทีม" />

      {selected ? <TeamDialog team={selected} theme={theme} onClose={() => setSelected(null)} /> : null}
    </section>
  );
}
