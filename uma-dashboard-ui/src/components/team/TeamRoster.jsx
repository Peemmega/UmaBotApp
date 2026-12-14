import { useMemo, useState } from "react";
import { FANS_ICON } from "../../api/teamApi";
import { mainStats, aptitudeRows } from "../../data/dashboardConfig";
import { statMeta } from "../../data/statMeta";
import { getGradeImage, statLetter } from "../../utils/grade";
import Reveal from "../ui/Reveal";
import { avatarUrl, c, fmt, onAvatarError } from "./shared";

const SHORT = { speed: "SPD", stamina: "STA", power: "PWR", gut: "GUT", wit: "WIT" };
const STAT_ICON = Object.fromEntries(statMeta.map((stat) => [stat.key, stat.icon]));

const GROUP_LABELS = ["Track", "Distance", "Style"]; // matches aptitudeRows order

// highest aptitude of each group; ties keep the first in group order
const bestAptitudes = (player) => aptitudeRows.map((row, i) => {
  const best = row.items.reduce((a, item) => (player[item.key] > player[a.key] ? item : a), row.items[0]);
  return { group: GROUP_LABELS[i], label: best.label, value: player[best.key] };
});

const Grade = ({ value }) => <img className={c("grade")} src={getGradeImage(statLetter(value))} alt={statLetter(value)} />;

function downloadCsv(rows) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
  link.download = "team.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

/* `members` come in join order. Details (`player`) are only passed to the team's trainer. */
export default function TeamRoster({ members, onOpenMember, onInvite }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("joined");
  const [view, setView] = useState("cards");
  const detailed = Boolean(onOpenMember);
  const leader = members.length > 1 ? members.reduce((a, m) => (Number(m.fans) > Number(a.fans) ? m : a)) : null;

  const visible = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const list = members.filter((m) => (m.username || "").toLocaleLowerCase().includes(query));
    if (sort === "name") list.sort((a, b) => (a.username || "").localeCompare(b.username || ""));
    if (sort === "fans") list.sort((a, b) => Number(b.fans || 0) - Number(a.fans || 0));
    return list;
  }, [members, search, sort]);

  const exportCsv = () => {
    const header = ["username", "fans", ...(detailed ? [...mainStats.map((s) => s.key), "best_surface", "best_distance", "best_style"] : [])];
    downloadCsv([header, ...visible.map((m) => [m.username, m.fans, ...(detailed && m.player ? [...mainStats.map((s) => m.player[s.key]), ...bestAptitudes(m.player).map((a) => a.label)] : [])])]);
  };

  const name = (member) => (
    <>
      {member.username}
      {leader && member.user_id === leader.user_id ? <span className={c("fx-ace")}>ACE</span> : null}
    </>
  );

  const spotlight = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${((event.clientX - rect.left) / rect.width) * 100}%`);
    event.currentTarget.style.setProperty("--my", `${((event.clientY - rect.top) / rect.height) * 100}%`);
  };

  return (
    <Reveal as="section" className={c("sheet-card")} id="team-members">
      <div className={c("title-banner")}>
        <h2>สาวม้าในทีม</h2>
        <span className={c("badge")}>{members.length} คน</span>
        <span className={c("spacer")} />
        {detailed ? <button type="button" onClick={() => setView(view === "cards" ? "table" : "cards")}>{view === "cards" ? "สลับเป็นตาราง" : "สลับเป็นรายการ"}</button> : null}
        {detailed ? <button type="button" onClick={exportCsv}>Export CSV</button> : null}
        {onInvite ? <button type="button" className={c("primary")} onClick={onInvite}>+ เชิญเข้าทีม</button> : null}
      </div>
      <div className={c("sheet-body")}>
        <div className={c("roster-toolbar")}>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาสมาชิกในทีม..." aria-label="ค้นหาสมาชิกในทีม" />
          <label className={c("sort-field")}>เรียงตาม
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="joined">วันที่เข้าร่วม</option>
              <option value="name">ชื่อ</option>
              <option value="fans">แฟนคลับ</option>
            </select>
          </label>
        </div>

        {!visible.length ? <p className={c("muted")}>{members.length ? "ไม่พบสมาชิกที่ตรงกับการค้นหา" : "ยังไม่มีสมาชิกในทีม"}</p> : view === "table" && detailed ? (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>ชื่อ</th><th>แฟนคลับ</th>{mainStats.map((s) => <th key={s.key}>{s.label}</th>)}{aptitudeRows.map((row) => <th key={row.title}>{row.title}</th>)}</tr></thead>
              <tbody>
                {visible.map((m) => (
                  <tr key={m.user_id}>
                    <td><button type="button" className={c("name-link")} onClick={() => onOpenMember(m)}>{m.username}</button></td>
                    <td>{fmt(m.fans)}</td>
                    {mainStats.map((s) => <td key={s.key}>{m.player?.[s.key] ?? "-"}</td>)}
                    {m.player ? bestAptitudes(m.player).map((a) => <td key={a.group}>{a.label}</td>) : aptitudeRows.map((row) => <td key={row.title}>-</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={c("member-list")}>
            {visible.map((m) => {
              const open = detailed ? () => onOpenMember(m) : undefined;
              return (
                <article
                  key={m.user_id}
                  className={c("member-row", !detailed && "is-plain")}
                  role={detailed ? "button" : undefined}
                  tabIndex={detailed ? 0 : undefined}
                  aria-label={detailed ? `เปิดข้อมูล ${m.username}` : undefined}
                  onClick={open}
                  onKeyDown={detailed ? (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } } : undefined}
                  onPointerMove={spotlight}
                >
                  <div className={c("id")}>
                    <div className={c("avatar")}><img src={avatarUrl(m.image_url)} alt="" onError={onAvatarError} /></div>
                    <div style={{ minWidth: 0 }}>
                      <div className={c("name")}>{name(m)}</div>
                      <div className={c("member-fans")}><img src={FANS_ICON} alt="แฟนคลับ" />{fmt(m.fans)}</div>
                    </div>
                  </div>
                  {detailed && m.player ? (
                    <>
                      <div>
                        <span className={c("col-title")}>STATS</span>
                        <div className={c("chips")}>
                          {mainStats.map((s) => (
                            <span className={c("apt-item")} key={s.key}>
                              <small>{SHORT[s.key]}</small>
                              <span className={c("chip")} title={`${s.label} ${m.player[s.key]}`}><img className={c("chip-icon")} src={STAT_ICON[s.key]} alt={s.label} />{m.player[s.key]}<Grade value={m.player[s.key]} /></span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className={c("col-title")}>APTITUDE</span>
                        <div className={c("chips")}>
                          {bestAptitudes(m.player).map((a) => (
                            <span className={c("apt-item")} key={a.group}>
                              <small>{a.group}</small>
                              <span className={c("chip")}><span className={c("chip-label")}>{a.label}</span>{a.value}<Grade value={a.value} /></span>
                            </span>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Reveal>
  );
}
