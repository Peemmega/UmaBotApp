/** Fans needed to enter and the reward for every finishing position. */
export default function RaceFanRewards({ required, rewards }) {
  if (!required && !rewards.length) return null;
  return (
    <section className="race-detail-panel race-detail-fans" aria-labelledby="race-fans-title">
      <h2 id="race-fans-title">รางวัล Fans</h2>
      <p className="race-detail-note">{required ? `ต้องมี ${required.toLocaleString()} Fans จึงลงแข่งได้` : "ลงแข่งได้โดยไม่กำหนด Fans ขั้นต่ำ"}</p>
      {rewards.length > 0 && (
        <ol>
          {rewards.map(({ rank, fans }) => (
            <li key={rank} className={rank <= 3 ? `is-place-${rank}` : undefined}>
              <span>อันดับ {rank}</span>
              <strong>+{fans.toLocaleString()}</strong>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
