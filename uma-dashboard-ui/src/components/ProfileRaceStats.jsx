import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { fetchRaceHistory } from "../api/raceHistoryApi";
import RaceHistoryDetailModal from "./RaceHistoryDetailModal";
import RaceHistoryView from "./RaceHistoryView";
import RaceRecordSummary from "./RaceRecordSummary";

const RECORD_FILTERS = [
  { value: "all", label: "ทั้งหมด" },
  { value: "official", label: "ทางการ" },
  { value: "practice", label: "ซ้อม" },
];

export default function ProfileRaceStats({ userId }) {
  const [races, setRaces] = useState([]);
  const [recordType, setRecordType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRace, setSelectedRace] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();

    async function loadAllRaces() {
      setLoading(true);
      setError("");
      try {
        const allRaces = [];
        let offset = 0;
        while (true) {
          const response = await fetchRaceHistory(`/player/${encodeURIComponent(userId)}/race-history?limit=100&offset=${offset}`, { signal: controller.signal });
          if (!response.ok) throw new Error("ไม่สามารถโหลดประวัติการแข่งได้");
          const data = await response.json();
          const batch = Array.isArray(data?.races) ? data.races : [];
          allRaces.push(...batch);
          if (batch.length < 100) break;
          offset += batch.length;
        }
        if (!controller.signal.aborted) setRaces(allRaces);
      } catch (loadError) {
        if (!controller.signal.aborted) setError(loadError.message || "เกิดข้อผิดพลาดระหว่างโหลดประวัติการแข่ง");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAllRaces();
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setSelectedRace(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const filteredRaces = useMemo(() => races.filter((race) => recordType === "all" || race.record_type === recordType), [races, recordType]);

  return (
    <section className="profile-race-stats" aria-labelledby="profile-race-title">
      <header className="profile-library-header profile-race-header">
        <div><span>บันทึกการแข่ง</span><h2 id="profile-race-title">สถิติการแข่ง</h2></div>
        <label className="profile-race-filter">
          <span>ประเภทการแข่ง</span>
          <select value={recordType} onChange={(event) => setRecordType(event.target.value)}>
            {RECORD_FILTERS.map((filter) => <option key={filter.value} value={filter.value}>{filter.label}</option>)}
          </select>
        </label>
      </header>

      {loading ? <p className="profile-page-status">กำลังโหลดประวัติการแข่ง...</p> : error ? <p className="profile-page-status is-error">{error}</p> : (
        <>
          <RaceRecordSummary records={filteredRaces} />
          {filteredRaces.length
            ? <RaceHistoryView key={recordType} records={filteredRaces} onOpen={setSelectedRace} title="ประวัติการแข่งทั้งหมด" />
            : <p className="profile-page-status">ยังไม่มีประวัติการแข่งในประเภทนี้</p>}
        </>
      )}

      {selectedRace && createPortal(<RaceHistoryDetailModal raceId={selectedRace.race_id} fallback={selectedRace} onClose={() => setSelectedRace(null)} />, document.body)}
    </section>
  );
}
