import { useEffect, useState } from "react";
import { CalendarDays, Check, MapPin } from "lucide-react";
import { Button, Dialog } from "./ui";
import { BOT_API_BASE } from "../api/playerApi";
import { getRaceImage } from "../utils/raceSchedule";
import { playSound } from "../utils/soundManager";
import "../styles/mailDialog.css";

const CHOICES = [
  ["self", "ลงแข่งเอง", "ฉันพร้อมเข้าร่วมการแข่งขัน"],
  ["bot_auto", "ใช้ Bot Auto", "ให้บอทลงแข่งแทน"],
];

const raceImage = (name) => getRaceImage({ name: String(name || "").replace(/\s*\(GI\)$/i, "") });

function formatRaceTime(detail) {
  const time = detail.race_time || "00:00";
  return new Date(`${detail.race_date}T${time.length === 5 ? `${time}:00` : time}+07:00`)
    .toLocaleString("th-TH", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Bangkok" });
}

/* Race registration request opened from the mailbox: the trainer approves it, or the trainee confirms.
   `onCompleted` runs after the answer is saved; the dialog then stays to show the result. */
export default function RaceRegistrationDialog({ mail, userId, theme, onClose, onCompleted }) {
  const [detail, setDetail] = useState(null);
  const [availability, setAvailability] = useState("self");
  const [state, setState] = useState({ busy: "", done: "", error: "" });
  const isTrainerApproval = mail.action_type === "race_registration_trainer";

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${BOT_API_BASE}/race-registrations/${mail.action_id}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "โหลดรายละเอียดไม่สำเร็จ");
        setDetail(data);
      })
      .catch((error) => { if (error.name !== "AbortError") setState((s) => ({ ...s, error: error.message })); });
    return () => controller.abort();
  }, [mail.action_id]);

  const respond = async (accepted) => {
    setState({ busy: accepted ? "accept" : "decline", done: "", error: "" });
    try {
      const response = await fetch(`${BOT_API_BASE}/race-registrations/${mail.action_id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actor_user_id: String(userId), accepted, availability: isTrainerApproval ? null : availability, mail_id: mail.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "ไม่สามารถตอบคำขอได้");
      playSound("click");
      setState({ busy: "", done: accepted ? "accepted" : "declined", error: "" });
      await onCompleted();
    } catch (error) {
      setState({ busy: "", done: "", error: error.message });
    }
  };

  const busy = Boolean(state.busy);
  const from = isTrainerApproval ? detail?.trainee_name : detail?.trainer_name;
  const accepted = state.done === "accepted";

  return (
    <Dialog label="คำขอลงทะเบียนแข่ง" onClose={onClose} closeDisabled={busy} profileType={theme} className="mail-dialog">
      <div className="mail-dialog-banner">
        {detail ? <img src={raceImage(detail.race_name)} alt="" /> : null}
        {accepted ? <span className="mail-dialog-badge"><Check size={22} strokeWidth={3.5} /></span> : null}
      </div>

      <div className="mail-dialog-body">
        {state.done ? (
          <div className="mail-dialog-result" role="status">
            <h2>{accepted ? (isTrainerApproval ? "อนุมัติเรียบร้อย" : "ลงทะเบียนเรียบร้อย") : "ปฏิเสธคำขอแล้ว"}</h2>
            <p>{accepted
              ? (isTrainerApproval ? "ระบบส่งแบบยืนยันความพร้อมให้สาวม้าแล้ว" : `คุณอยู่ในรายชื่อ ${detail?.race_name} แล้ว`)
              : "ระบบบันทึกคำตอบของคุณแล้ว"}</p>
            <div className="mail-dialog-actions"><Button onClick={onClose}>ตกลง</Button></div>
          </div>
        ) : (
          <>
            <span className="mail-dialog-kicker">{isTrainerApproval ? "คำขอจากสาวม้า" : "คำขอจากเทรนเนอร์"}</span>
            <h2>{detail ? detail.race_name : state.error ? "เปิดคำขอไม่ได้" : "กำลังโหลด..."}</h2>
            {detail ? (
              <>
                <p>{from ? <><strong>{from}</strong> </> : null}{isTrainerApproval ? "ขออนุมัติลงแข่งรายการนี้" : "ส่งคำขอให้คุณลงแข่งรายการนี้"}</p>
                <div className="mail-dialog-pills">
                  <span><CalendarDays size={18} aria-hidden="true" />{formatRaceTime(detail)}</span>
                  <span><MapPin size={18} aria-hidden="true" />{detail.venue || "กำลังอัปเดต"}</span>
                </div>
                {isTrainerApproval ? null : (
                  <fieldset className="mail-dialog-choices">
                    <legend>ความพร้อมในการแข่ง</legend>
                    {CHOICES.map(([value, label, hint]) => (
                      <label key={value} className={availability === value ? "is-selected" : ""}>
                        <input type="radio" name="availability" value={value} checked={availability === value} onChange={() => setAvailability(value)} />
                        <strong>{label}</strong>
                        <span>{hint}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </>
            ) : null}

            {state.error ? <p className="mail-dialog-error" role="alert">{state.error}</p> : null}

            <div className="mail-dialog-actions">
              <Button variant="secondary" onClick={() => respond(false)} disabled={busy || !detail}>{state.busy === "decline" ? "กำลังบันทึก..." : "ปฏิเสธ"}</Button>
              <Button onClick={() => respond(true)} disabled={busy || !detail}>
                {state.busy === "accept" ? "กำลังบันทึก..." : isTrainerApproval ? "อนุมัติคำขอ" : "ยืนยันการลงทะเบียน"}
              </Button>
            </div>
            <button type="button" className="mail-dialog-later" onClick={onClose} disabled={busy}>ไว้ตัดสินใจทีหลัง</button>
          </>
        )}
      </div>
    </Dialog>
  );
}
