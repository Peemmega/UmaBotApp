import { useId, useRef, useState } from "react";
import { LayoutList, Table2 } from "lucide-react";
import { loadRaceView, RACE_VIEWS, saveRaceView } from "../utils/raceRecord.js";
import RaceFormList from "./RaceFormList";
import RaceFormTable from "./RaceFormTable";
import { Pagination } from "./ui";
import "../styles/raceFormList.css";

const VIEW_TABS = {
  card: { label: "การ์ด", Icon: LayoutList, pageSize: 6 },
  table: { label: "ตาราง", Icon: Table2, pageSize: 10 },
};

/**
 * Race history with a card/table switch and paging. Give it a `key` that changes
 * with the active filter so paging restarts from the first record.
 */
export default function RaceHistoryView({ records, onOpen, title, label = "ประวัติการแข่ง" }) {
  const [view, setView] = useState(loadRaceView);
  const [offset, setOffset] = useState(0);
  const tabRefs = useRef({});
  const id = useId();

  const { pageSize } = VIEW_TABS[view];
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize));
  // Derived from the first visible record, so switching view keeps the reader's place.
  const page = Math.min(Math.floor(offset / pageSize) + 1, pageCount);
  const start = (page - 1) * pageSize;
  const pageRecords = records.slice(start, start + pageSize);
  const View = view === "table" ? RaceFormTable : RaceFormList;

  const selectView = (next) => {
    setView(next);
    saveRaceView(next);
  };

  const handleTabKeyDown = (event) => {
    const index = RACE_VIEWS.indexOf(view);
    const last = RACE_VIEWS.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectView(RACE_VIEWS[target]);
    tabRefs.current[RACE_VIEWS[target]]?.focus();
  };

  return (
    <div className="race-history-view">
      <div className="race-view-bar">
        <div className="race-view-heading">
          {title && <h3>{title}</h3>}
          <span>{start + 1}–{start + pageRecords.length} จาก {records.length.toLocaleString()} รายการ</span>
        </div>
        <div className="race-view-tabs" role="tablist" aria-label="รูปแบบการแสดงผล">
          {RACE_VIEWS.map((value) => {
            const { label: tabLabel, Icon } = VIEW_TABS[value];
            const selected = view === value;
            return (
              <button
                key={value}
                ref={(node) => { tabRefs.current[value] = node; }}
                type="button"
                role="tab"
                id={`${id}-${value}`}
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectView(value)}
                onKeyDown={handleTabKeyDown}
              >
                <Icon size={17} aria-hidden="true" />{tabLabel}
              </button>
            );
          })}
        </div>
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${view}`}>
        <View records={pageRecords} onOpen={onOpen} label={label} />
      </div>
      <Pagination page={page} pageCount={pageCount} onPageChange={(next) => setOffset((next - 1) * pageSize)} label={label} />
    </div>
  );
}
