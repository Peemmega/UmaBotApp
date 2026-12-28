import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "../styles/skillsPage.css"; // some pages get shared styles through this import
import "../styles/toast.css";

const DURATION_MS = 3000;

export default function Toast({ message, type = "success", onClose }) {
  const isError = type === "error";
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Restart only for a new message, so the timer stays in step with the progress bar.
  useEffect(() => {
    const timer = setTimeout(() => closeRef.current(), DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, type]);

  const toast = (
    <div
      key={`${type}-${message}`}
      className={`toast ${type}`}
      role={isError ? "alert" : "status"}
      style={{ "--toast-duration": `${DURATION_MS}ms` }}
    >
      <span className="toast-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {isError ? <path d="M12 6v7M12 18h.01" /> : <path d="M5 12.5l4.5 4.5L19 7.5" />}
        </svg>
      </span>
      <div className="toast-body">
        <strong>{isError ? "เกิดข้อผิดพลาด" : "สำเร็จ"}</strong>
        <p>{message}</p>
      </div>
      <button type="button" className="toast-close" onClick={onClose} aria-label="ปิดการแจ้งเตือน">×</button>
      <span className="toast-progress" aria-hidden="true" />
    </div>
  );

  return typeof document === "undefined" ? toast : createPortal(toast, document.body);
}
