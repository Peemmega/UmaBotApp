import { BookOpen, LibraryBig, CalendarDays, Calculator, Flag, Shield, Sparkles, Trophy, UserRound, UsersRound, House } from "lucide-react";

export const dataBookTabs = [
  { key: "chars", label: "ตัวละคร", Icon: UsersRound },
  { key: "skills", label: "สกิล", Icon: Sparkles },
  { key: "races", label: "รายการแข่ง", Icon: Trophy },
  { key: "teams", label: "ทีม", Icon: Shield },
];

export const gameNavItems = [
  { key: "home", label: "หน้าแรก", Icon: House },
  { key: "profile", label: "โปรไฟล์", Icon: UserRound },
  { key: "team", label: "ทีม", Icon: Shield }, // shown only with useTeamAccess
  // Opens the first Data Books tab; the other tabs keep their own page keys and URLs.
  { key: "chars", label: "Data Books", Icon: LibraryBig },
  { key: "news", label: "กิจกรรม", Icon: CalendarDays },
  { key: "race", label: "ห้องซ้อมวิ่ง", Icon: Flag },
  { key: "tools", label: "เครื่องมือ", Icon: Calculator },
  { key: "room-bookings", label: "จองห้องแข่ง", Icon: CalendarDays },
  { key: "tutorials", label: "เอกสาร", Icon: BookOpen, href: "https://docs.google.com/document/d/1Pi9xiyC6ontJzZ-cISxPAxtUi0LBWfMnmoWNUib8uCo/edit?usp=sharing" },
];
