import { GameCard, SectionHeader } from "../../components/ui";

export default function QAPage() {
  return (
    <GameCard>
      <SectionHeader level={1} kicker="คู่มือสถาบัน" title="Q&A" />

      <div className="padding-content">
        <p className="page-placeholder">หน้านี้ไว้ใส่คำถามและคำตอบ</p>
      </div>
    </GameCard>
  );
}
