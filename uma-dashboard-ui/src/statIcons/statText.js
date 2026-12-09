import { createElement } from "react";
import speedIcon from "../assets/icons/Speed.webp";
import staminaIcon from "../assets/icons/Stamina.webp";
import powerIcon from "../assets/icons/Power.webp";
import gutIcon from "../assets/icons/Gut.webp";
import witIcon from "../assets/icons/Wit.webp";
import "./statIcons.css";

/* Stat names written in running text become icons: icon only inside a formula, icon + name everywhere else. */
const STAT_ICONS = { Speed: speedIcon, Stamina: staminaIcon, Power: powerIcon, Guts: gutIcon, Gut: gutIcon, Wit: witIcon };
const STAT_REGEX = /(?<![A-Za-z])(Speed|Stamina|Power|Guts?|Wit(?!\s+Reroll))(?![A-Za-z])/g;
const OPERATORS = "×+−=÷*";

function isFormula(text, start, end) {
  const before = text.slice(0, start).trimEnd().slice(-1);
  const after = text.slice(end).trimStart().charAt(0);
  return (before !== "" && OPERATORS.includes(before)) || (after !== "" && OPERATORS.includes(after));
}

export function StatInline({ word, iconOnly }) {
  const icon = createElement("img", { src: STAT_ICONS[word], alt: iconOnly ? word : "", title: iconOnly ? word : undefined, className: "stat-inline-icon" });
  // Custom tag name so surrounding `span` / `small` rules in the host page never restyle the label.
  return createElement("stat-inline", { className: iconOnly ? "is-icon-only" : undefined }, icon, iconOnly ? null : word);
}

/* Returns the original string when nothing matches, otherwise an array of strings and <StatInline>. */
export function iconizeString(text) {
  if (!text || !/Speed|Stamina|Power|Gut|Wit/.test(text)) return text;
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(STAT_REGEX)) {
    const end = match.index + match[0].length;
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(createElement(StatInline, { key: `${match.index}-${match[0]}`, word: match[0], iconOnly: isFormula(text, match.index, end) }));
    last = end;
  }
  if (!parts.length) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function iconizeChildren(children) {
  if (typeof children === "string") return iconizeString(children);
  if (!Array.isArray(children)) return children;
  let changed = false;
  const next = children.map((child) => {
    const result = typeof child === "string" ? iconizeString(child) : Array.isArray(child) ? iconizeChildren(child) : child;
    if (result !== child) changed = true;
    return result;
  });
  return changed ? next : children;
}

const SKIP = new Set(["option", "textarea", "title", "script", "style", "input", "svg", "text", "tspan", "code", "pre", "select"]);

export function iconizeProps(type, props) {
  if (typeof type !== "string" || SKIP.has(type) || !props || props.children == null || props["data-stat-plain"] !== undefined) return props;
  const children = iconizeChildren(props.children);
  return children === props.children ? props : { ...props, children };
}
