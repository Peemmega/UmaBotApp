/* One entrant's run, derived from GET /race-history/{race_id}. */
export default function raceRun(detail, userId) {
  const me = detail.participants.find((p) => String(p.uma_id) === String(userId) || String(p.participant_id) === String(userId));
  const mine = (row) => row.participant_id === me?.participant_id;
  const turns = detail.turns.filter(mine).sort((a, b) => a.turn_number - b.turn_number);
  const actions = detail.actions.filter(mine);
  const snapshot = me?.snapshot || me?.snapshot_json || {};
  // skills actually triggered, grouped by id with a use count
  const used = new Map();
  actions.filter((a) => a.action_type === "skill").forEach((a) => {
    const data = a.action_data || a.action_data_json || {};
    const id = data.skill_id || "-";
    const entry = used.get(id) || { id, name: data.skill_name || id, count: 0 };
    entry.count += 1;
    used.set(id, entry);
  });
  const equipped = (Array.isArray(snapshot.skills) ? snapshot.skills : [])
    .map((s) => (typeof s === "string" ? { id: s, name: s } : { id: s?.id || s?.skill_id || "-", name: s?.name || s?.id || s?.skill_id || "-" }));
  return {
    ...detail.race,
    ...me,
    positions: turns.map((t) => t.position),
    gains: turns.map((t, i) => t.score_after - (i ? turns[i - 1].score_after : 0)),
    staminaStart: turns[0]?.stamina_before ?? null,
    staminaEnd: turns[turns.length - 1]?.stamina_after ?? null,
    baseStats: snapshot.base_stats || {},
    usedSkills: [...used.values()],
    equippedSkills: equipped,
    skillsUsed: actions.filter((a) => a.action_type === "skill").length,
    zoneTurn: actions.find((a) => a.action_type === "zone")?.turn_number ?? null,
  };
}
