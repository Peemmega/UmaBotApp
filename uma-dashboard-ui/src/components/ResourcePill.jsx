import React from "react";
import useCountUp from "../hooks/useCountUp";

export default function ResourcePill({ icon, label, value }) {
  const counted = useCountUp(value, 1200);
  const shown = typeof value === "number" ? counted : value;

  return (
    <div>
      <div className="resource-label">{label}</div>

      <div className="resource-pill">
        <div className="resource-text">
          <div className="resource-value">{shown ?? 0}</div>
        </div>
        <img src={icon} alt={label} className="resource-icon" />
      </div>
    </div>
  );
}