import { useEffect, useState } from "react";
import { Check, Users } from "lucide-react";
import { Button, Dialog } from "./ui";
import { FANS_ICON, getInvitation, respondInvitation } from "../api/teamApi";
import { DEFAULT_AVATAR_URL, toAbsoluteBotUrl } from "../utils/avatar";
import { playSound } from "../utils/soundManager";
import "../styles/teamInvitation.css";

const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37 + 5) % 100}%`,
  animationDelay: `${(i % 7) * 0.08}s`,
  background: ["var(--uma-primary)", "var(--uma-pink)", "var(--uma-gold)", "var(--uma-sky)"][i % 4],
}));

/* Opened from a mailbox invitation. `onResponded` runs after the answer is saved;
   the dialog then stays to show the result. */
export default function TeamInvitationDialog({ mail, userId, theme, onClose, onResponded, onOpenTeam }) {
  const [info, setInfo] = useState(null); // null: loading, false: no details available
  const [state, setState] = useState({ busy: "", done: "", error: "" });

  useEffect(() => {
    const controller = new AbortController();
    getInvitation(mail.invitation_id, userId, controller.signal)
      .then(setInfo)
      // an older bot has no details endpoint: the mail text is enough to answer
      .catch((error) => { if (error.name !== "AbortError") setInfo(false); });
    return () => controller.abort();
  }, [mail.invitation_id, userId]);

  const respond = async (accepted) => {
    setState({ busy: accepted ? "accept" : "decline", done: "", error: "" });
    try {
      await respondInvitation(mail.invitation_id, userId, accepted);
      playSound("click");
      setState({ busy: "", done: accepted ? "accepted" : "declined", error: "" });
      onResponded(accepted);
    } catch (error) {
      setState({ busy: "", done: "", error: error.message });
    }
  };

  const trainerName = info?.trainer?.name;
  const teamName = info?.team_name || (trainerName ? `ทีมของ ${trainerName}` : "คำเชิญเข้าทีม");
  const expired = info && info.status !== "pending" && !state.done;

  return (
    <Dialog label="คำเชิญเข้าทีม" onClose={onClose} closeDisabled={Boolean(state.busy)} profileType={theme} className="team-invitation">
      <div className="team-invitation-cover" aria-hidden="true" />
      <div className={`team-invitation-portrait${state.done === "accepted" ? " is-accepted" : ""}`}>
        <img
          src={toAbsoluteBotUrl(info?.trainer?.image_url) || DEFAULT_AVATAR_URL}
          alt=""
          onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_AVATAR_URL; }}
        />
        {state.done === "accepted" ? <span><Check size={20} strokeWidth={3.5} /></span> : null}
      </div>

      <div className="team-invitation-body">
        {state.done ? (
          <div className="team-invitation-result" role="status">
            {state.done === "accepted" ? <div className="team-invitation-confetti" aria-hidden="true">{CONFETTI.map((style, i) => <i key={i} style={style} />)}</div> : null}
            <h2>{state.done === "accepted" ? "ยินดีต้อนรับเข้าทีม!" : "ปฏิเสธคำเชิญแล้ว"}</h2>
            <p>{state.done === "accepted" ? `คุณเป็นสมาชิกของ ${teamName} แล้ว` : "ระบบแจ้งเทรนเนอร์ให้แล้ว"}</p>
            <div className="team-invitation-actions">
              <Button variant="secondary" onClick={onClose}>ปิด</Button>
              {state.done === "accepted" ? <Button onClick={onOpenTeam}>ไปหน้าทีม</Button> : null}
            </div>
          </div>
        ) : (
          <>
            <span className="team-invitation-kicker">คำเชิญเข้าทีม</span>
            <h2>{info === null ? "กำลังโหลด..." : teamName}</h2>
            <p>{trainerName ? <><strong>{trainerName}</strong> เชิญคุณเข้าร่วมทีม</> : mail.message}</p>

            {info ? (
              <div className="team-invitation-stats">
                <span><Users size={18} aria-hidden="true" />สมาชิก <b>{info.member_count}</b></span>
                <span><img src={FANS_ICON} alt="" />แฟนคลับทีม <b>{Number(info.fans || 0).toLocaleString()}</b></span>
              </div>
            ) : null}

            {state.error ? <p className="team-invitation-error" role="alert">{state.error}</p> : null}
            {expired ? <p className="team-invitation-error">คำเชิญนี้ถูกตอบไปแล้ว</p> : null}

            <div className="team-invitation-actions">
              {expired ? <Button variant="secondary" onClick={onClose}>ปิด</Button> : (
                <>
                  <Button variant="secondary" onClick={() => respond(false)} disabled={Boolean(state.busy) || info === null}>{state.busy === "decline" ? "กำลังบันทึก..." : "ปฏิเสธ"}</Button>
                  <Button onClick={() => respond(true)} disabled={Boolean(state.busy) || info === null}>{state.busy === "accept" ? "กำลังบันทึก..." : "เข้าร่วมทีม"}</Button>
                </>
              )}
            </div>
            {!expired ? <button type="button" className="team-invitation-later" onClick={onClose} disabled={Boolean(state.busy)}>ไว้ตัดสินใจทีหลัง</button> : null}
          </>
        )}
      </div>
    </Dialog>
  );
}
