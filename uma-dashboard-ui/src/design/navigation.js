import { BookOpen, CalendarDays, Calculator, Flag, GraduationCap, Sparkles, Trophy, UserRound, UsersRound, House } from "lucide-react";

export const gameNavItems = [
  { key: "home", label: "หน้าแรก", Icon: House },
  { key: "profile", label: "โปรไฟล์", Icon: UserRound },
  { key: "chars", label: "ตัวละคร", Icon: UsersRound },
  { key: "races", label: "รายการแข่ง", Icon: Trophy },
  { key: "news", label: "กิจกรรม", Icon: CalendarDays },
  { key: "skills", label: "สกิล", Icon: Sparkles },
  { key: "race", label: "ห้องซ้อมวิ่ง", Icon: Flag },
  { key: "training", label: "หลักสูตร", Icon: GraduationCap },
  { key: "tools", label: "เครื่องมือ", Icon: Calculator },
  { key: "room-bookings", label: "จองห้องแข่ง", Icon: CalendarDays },
  { key: "tutorials", label: "เอกสาร", Icon: BookOpen, href: "https://docs.google.com/document/d/1Pi9xiyC6ontJzZ-cISxPAxtUi0LBWfMnmoWNUib8uCo/edit?usp=sharing" },
];
