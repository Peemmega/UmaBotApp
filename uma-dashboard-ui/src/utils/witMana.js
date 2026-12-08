/* Wit (Mana) available at a given turn, exactly as the website's Wit calculator (Tools page) and the Discord bot compute it:
   it starts at 100 + 10 x Wit, then adds an already-rounded regeneration value each turn. Python-style rounding (half to even). */

export function roundLikePython(value) {
  const lower = Math.floor(value);
  const fraction = value - lower;
  if (Math.abs(fraction - 0.5) < Number.EPSILON * 8) return lower % 2 === 0 ? lower : lower + 1;
  return Math.round(value);
}

export function getWitValue({ wisdom, turn, styleModifier }) {
  const baseValue = 100 + wisdom * 10;
  const baseWitGain = 10 + wisdom * 2;
  const effectiveWitGain = roundLikePython(baseWitGain * styleModifier);
  return baseValue + effectiveWitGain * (turn - 1);
}
