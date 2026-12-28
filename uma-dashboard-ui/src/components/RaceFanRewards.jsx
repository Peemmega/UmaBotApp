import { useState } from "react";
import { FANS_ICON } from "../api/teamApi";
import { Dialog } from "./ui";

/** Fans needed to enter and the winner's reward; every other position is in a modal. */
export default function RaceFanRewards({ required, rewards, profileType }) {
  const [showAll, setShowAll] = useState(false);
  if (!required && !rewards.length) return null;
  const first = rewards.find(({ rank }) => rank === 1);
  return (
    <section className="race-detail-panel race-detail-fans" aria-label="Fans">
      <dl className="race-detail-fans-summary">
        <dt>Fans ที่ต้องมีอย่างต่ำเพื่อลงสมัคร</dt>
        <dd>{required ? required.toLocaleString() : "ไม่กำหนดขั้นต่ำ"}</dd>
        {rewards.length > 0 && (
          <>
            <dt>Fans ที่จะได้รับ</dt>
            <dd>
              {first && <span>{first.fans.toLocaleString()} สำหรับอันดับ 1</span>}
              <button type="button" aria-haspopup="dialog" onClick={() => setShowAll(true)}>ดูทั้งหมด</button>
            </dd>
          </>
        )}
      </dl>
      {showAll && (
        <Dialog title="รางวัล Fans ทุกอันดับ" className="race-fans-modal race-detail-fans" profileType={profileType} onClose={() => setShowAll(false)}>
          <table>
            <thead>
              <tr>
                <th scope="col">อันดับ</th>
                <th scope="col">Fans ที่ได้รับ</th>
              </tr>
            </thead>
            <tbody>
              {rewards.map(({ rank, fans }) => (
                <tr key={rank} className={rank <= 3 ? `is-place-${rank}` : undefined}>
                  <th scope="row">อันดับ {rank}</th>
                  <td>
                    <span className="race-detail-fans-value">
                      <img src={FANS_ICON} alt="" width="20" height="20" />
                      +{fans.toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Dialog>
      )}
    </section>
  );
}
