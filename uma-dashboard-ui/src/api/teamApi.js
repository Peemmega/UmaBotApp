import { BOT_API_BASE } from "./playerApi";
import { fetchRaceHistory } from "./raceHistoryApi";

export const FANS_ICON = `${BOT_API_BASE}/app/assets/icons/fans.png`;
const id = encodeURIComponent;

async function request(path, options) {
  const response = await fetch(`${BOT_API_BASE}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `โหลดข้อมูลไม่สำเร็จ (${response.status})`);
  return data;
}

const send = (path, method, body) => request(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const getTeams = (signal) => request("/teams", { signal });
export const getTeam = (trainerId, signal) => request(`/trainer/${id(trainerId)}/team`, { signal });
export const getMyTrainer = (traineeId, signal) => request(`/trainee/${id(traineeId)}/trainer`, { signal });
export const getTrainerPreset = (trainerId, signal) => request(`/profiles/preset/${id(trainerId)}?profile_type=trainer`, { signal });
export const getMember = (userId, signal) => request(`/player/${id(userId)}`, { signal });
export const getAvailableTrainees = (trainerId, signal) => request(`/trainer/${id(trainerId)}/available-trainees`, { signal });
export const inviteTrainee = (trainerId, traineeId) => send("/trainer/invitations", "POST", { trainer_user_id: String(trainerId), trainee_user_id: String(traineeId) });
export const getInvitation = (invitationId, traineeId, signal) => request(`/trainer/invitations/${id(invitationId)}?trainee_user_id=${id(traineeId)}`, { signal });
export const respondInvitation = (invitationId, traineeId, accepted) => send(`/trainer/invitations/${id(invitationId)}/respond`, "POST", { trainee_user_id: String(traineeId), accepted });
export const renameTeam = (trainerId, name) => send(`/trainer/${id(trainerId)}/team/name`, "PUT", { name });

/* Race history goes through the web app so the viewer is attached (needed for practice races).
   Where that proxy is missing, fall back to the bot API, which answers with official races only. */
export async function readHistory(path, signal) {
  try {
    const response = await fetchRaceHistory(path, { signal });
    if (response.ok) return await response.json();
  } catch (error) {
    if (error.name === "AbortError") throw error;
  }
  return request(path, { signal });
}

/* Official races won by any of these members, newest first. Includes wins from before they joined. */
export async function readMemberWins(userIds, signal) {
  const results = await Promise.allSettled(userIds.map((userId) => readAllHistory(`/player/${id(userId)}/race-history?record_type=official`, signal)));
  if (results.length && results.every((r) => r.status === "rejected")) throw results[0].reason;
  return results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((race) => race.final_rank === 1)
    .sort((a, b) => String(b.finished_at).localeCompare(String(a.finished_at)));
}

/* Every row of a paged history list (the API returns at most 100 per request). */
export async function readAllHistory(path, signal) {
  const rows = [];
  const joiner = path.includes("?") ? "&" : "?";
  for (let page = 0; page < 10; page += 1) {
    const { races = [] } = await readHistory(`${path}${joiner}limit=100&offset=${page * 100}`, signal);
    rows.push(...races);
    if (races.length < 100) break;
  }
  return rows;
}
