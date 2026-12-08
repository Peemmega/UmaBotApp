import { ChevronsRight } from "lucide-react";
import { getNewsDescription, getNewsImage, getNewsKind, getNewsTimestamp } from "../utils/newsItems";
import "../styles/newsListingCard.css";

export default function NewsListingCard({ item, onDetails, compact = false, dateOnly = false }) {
  const kind = getNewsKind(item);
  const kindLabel = {
    event: "Event",
    race: "Race",
    news: "News",
    patch: "Patch Note",
  }[kind];
  const image = getNewsImage(item);
  // dateOnly: show DD/MM/YYYY without the time of day.
  const dateMatch = dateOnly ? String(item.date || "").match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
  const timestamp = dateMatch ? `${dateMatch[3]}/${dateMatch[2]}/${dateMatch[1]}` : getNewsTimestamp(item);
  const isClickable = typeof onDetails === "function";
  const openDetails = () => onDetails?.(item);

  const handleKeyDown = (event) => {
    if (!isClickable || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    openDetails();
  };

  return <article
    className={`news-listing-card is-${kind}${compact ? " is-compact" : ""}${isClickable ? " is-clickable" : ""}`}
    role={isClickable ? "button" : undefined}
    tabIndex={isClickable ? 0 : undefined}
    aria-label={isClickable ? `ดูรายละเอียด ${item.name || item.title || item.id}` : undefined}
    onClick={isClickable ? openDetails : undefined}
    onKeyDown={handleKeyDown}
  >
    {image ? <img className="news-listing-banner" src={image} alt="" loading="lazy" /> : null}
    <div className="news-listing-content">
      <div className="news-listing-meta">
        <span className="news-listing-kind">{kindLabel}</span>
        <time>{timestamp}</time>
      </div>
      <h3>{item.name || item.title || item.id}</h3>
      <p>{getNewsDescription(item)}</p>
      <span className="news-listing-details">
        ดูรายละเอียด <ChevronsRight size={22} strokeWidth={2} aria-hidden="true" />
      </span>
    </div>
  </article>;
}
