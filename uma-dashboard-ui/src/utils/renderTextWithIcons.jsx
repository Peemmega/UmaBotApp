import staminaIcon from "../assets/icons/Stamina.webp";

const STAMINA_EMOJI_PATTERN = /(<a?:Stamina:\d+>)/g;

export function renderTextWithIcons(text) {
  if (!text) return null;

  return String(text).split(STAMINA_EMOJI_PATTERN).map((part, index) => {
    if (/^<a?:Stamina:\d+>$/.test(part)) {
      return (
        <img
          key={index}
          src={staminaIcon}
          alt="Stamina"
          className="inline-icon"
        />
      );
    }

    return part;
  });
}
