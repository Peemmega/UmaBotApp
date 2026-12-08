import staminaIcon from "../../assets/icons/Stamina.webp";

/* Skill effect text as the Skills page shows it: Discord Stamina emoji tokens become the Stamina icon. */
export default function SkillText({ text }) {
  return <>{String(text).split(/(<a?:Stamina:\d+>)/g).map((part, index) => (/^<a?:Stamina:\d+>$/.test(part)
    ? <img key={index} src={staminaIcon} alt="Stamina" className="inline-icon" />
    : part))}</>;
}
