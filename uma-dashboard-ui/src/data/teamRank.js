/* Team Rank thresholds: minimum total team fans per rank. Index matches utx_txt_rank_NN.png.
   These numbers are a game rule chosen for the first version; change them here. */
export const TEAM_RANKS = ["G", "G+", "F", "F+", "E", "E+", "D", "D+", "C", "C+", "B", "B+", "A", "A+", "S", "S+", "SS", "SS+", "UG"];
const RANK_MIN = [0, 10000, 25000, 50000, 80000, 120000, 170000, 230000, 300000, 380000, 470000, 570000, 680000, 800000, 950000, 1100000, 1300000, 1500000, 2000000];

const icons = import.meta.glob("../assets/rank_icon/utx_txt_rank_*.png", { eager: true, import: "default" });
export const rankIcon = (index) => icons[`../assets/rank_icon/utx_txt_rank_${String(index).padStart(2, "0")}.png`];
export const rankMin = (index) => RANK_MIN[index];

export function teamRank(totalFans) {
  let index = 0;
  while (index + 1 < RANK_MIN.length && totalFans >= RANK_MIN[index + 1]) index += 1;
  const next = RANK_MIN[index + 1];
  return {
    index,
    label: TEAM_RANKS[index],
    next: next ? TEAM_RANKS[index + 1] : null,
    remaining: next ? next - totalFans : 0,
    progress: next ? (totalFans - RANK_MIN[index]) / (next - RANK_MIN[index]) : 1,
  };
}
