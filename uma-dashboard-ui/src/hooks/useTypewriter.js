import { useCallback, useEffect, useMemo, useState } from "react";
import { startTypingSound, stopTypingSound } from "../utils/typingSound";
import { TERM_BY_ALIAS, TERM_REGEX } from "../data/trainingGlossary";

const DEFAULT_SPEED_MS = 24;
const THAI_COMBINING = /[ัิ-ฺ็-๎]/;

/* Split into grapheme clusters so Thai vowels and tone marks never appear detached. */
export function splitGraphemes(text) {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    return Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text), (part) => part.segment);
  }
  const parts = [];
  for (const char of Array.from(text)) {
    if (parts.length && THAI_COMBINING.test(char)) parts[parts.length - 1] += char;
    else parts.push(char);
  }
  return parts;
}

const RICH_MARKUP = /\*\*(.+?)\*\*|\{(orange|green|blue|red|pink|purple)\|(.+?)\}/g;

/* Narrator markup: **bold** and {orange|colored bold}. Colors: orange, green, blue, red, pink, purple. */
export function parseRich(line) {
  const runs = [];
  let last = 0;
  for (const match of line.matchAll(RICH_MARKUP)) {
    if (match.index > last) runs.push({ text: line.slice(last, match.index), mark: null });
    if (match[1] !== undefined) runs.push({ text: match[1], mark: "bold" });
    else runs.push({ text: match[3], mark: match[2] });
    last = match.index + match[0].length;
  }
  if (last < line.length) runs.push({ text: line.slice(last), mark: null });
  return runs;
}

export const stripRich = (line) => parseRich(line).map((run) => run.text).join("");

/* Marks the first occurrence of each glossary keyword per step so the narrator can link it. */
function splitTerms(text, seen) {
  const pieces = [];
  let last = 0;
  for (const match of text.matchAll(TERM_REGEX)) {
    const key = TERM_BY_ALIAS[match[1]];
    if (seen.has(key)) continue;
    seen.add(key);
    if (match.index > last) pieces.push({ text: text.slice(last, match.index), term: null });
    pieces.push({ text: match[1], term: key });
    last = match.index + match[1].length;
  }
  if (last < text.length) pieces.push({ text: text.slice(last), term: null });
  return pieces;
}

const cellsOf = (line, seen) => parseRich(line).flatMap((run) => splitTerms(run.text, seen)
  .flatMap((piece) => splitGraphemes(piece.text).map((ch) => ({ ch, mark: run.mark, term: piece.term }))));

function groupRuns(cells) {
  const runs = [];
  for (const cell of cells) {
    const previous = runs[runs.length - 1];
    if (previous && previous.mark === cell.mark && previous.term === cell.term) previous.text += cell.ch;
    else runs.push({ text: cell.ch, mark: cell.mark, term: cell.term });
  }
  return runs;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/* Reveals the lines one grapheme at a time with a looping sound. `finished` flips to true once every
   line is shown; `skip` completes the text immediately. Remount (key the parent) to restart. */
export function useTypewriter(lines, { speed = DEFAULT_SPEED_MS } = {}) {
  const segments = useMemo(() => {
    const seen = new Set();
    return lines.map((line) => cellsOf(line, seen));
  }, [lines]);
  const total = useMemo(() => segments.reduce((sum, line) => sum + line.length, 0), [segments]);
  const [count, setCount] = useState(() => (prefersReducedMotion() ? Number.MAX_SAFE_INTEGER : 0));
  const finished = count >= total;

  useEffect(() => {
    if (finished) return undefined;
    const timer = window.setInterval(() => setCount((value) => value + 1), speed);
    return () => window.clearInterval(timer);
  }, [finished, speed]);

  useEffect(() => {
    if (finished) return undefined;
    startTypingSound();
    return stopTypingSound;
  }, [finished]);

  const skip = useCallback(() => setCount(Number.MAX_SAFE_INTEGER), []);

  const parts = useMemo(() => segments.map((line, index) => {
    const offset = segments.slice(0, index).reduce((sum, previous) => sum + previous.length, 0);
    const revealed = Math.max(0, Math.min(line.length, count - offset));
    return { shown: groupRuns(line.slice(0, revealed)), rest: groupRuns(line.slice(revealed)) };
  }), [segments, count]);

  return { parts, finished, skip };
}
