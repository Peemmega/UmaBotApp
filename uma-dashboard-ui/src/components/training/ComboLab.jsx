/** @jsxImportSource @stat-icons */
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import rules from "../../data/systemGuideRules.json";
import { PRACTICE_SKILLS } from "../../data/practiceSkills";
import { getSkillIcon } from "../../utils/getSkillIcon";
import { describeRaceEffect } from "../../utils/raceEffects";
import * as E from "../../utils/practiceRace";

/* Lesson lab: one frozen turn (Pace · Phase 4 · straight · In Pack) rolled with different real skills and a Zone.
   Shows the dice, each bonus line and the total, next to the average of 400 rolls, so the learner sees that several
   skills and the Zone stack inside the same Run. Same engine as the practice race. */

const STYLE = "Pace";
const TURN = 7;
const STATS = { speed: 6, stamina: 3, power: 5, gut: 2, wit: 5 };
const MANA = 180;
const SKILL_IDS = ["vel_024", "vel_047", "vel_016", "vel_050", "acc_017"];
const ZONE = { flat: 2, add_dkh: 1, cap_floor: 0, self_heal_stamina: 0, modify_current_speed: 0, race_speed: 0, reduce_block_penalty: 0 };
const AVERAGE_ROLLS = 400;
const skillById = Object.fromEntries(PRACTICE_SKILLS.map((skill) => [skill.id, skill]));

function effectLines(skill) {
  return skill.effects.map((effect) => {
    const phase = effect.condition;
    if (phase && (phase.phase_min !== undefined || phase.phase_max !== undefined) && (E.phaseOf(TURN, 8) < (phase.phase_min ?? 1) || E.phaseOf(TURN, 8) > (phase.phase_max ?? 4))) return null;
    try { return describeRaceEffect(effect); } catch { return null; }
  }).filter(Boolean);
}

/* Build the scenario with the chosen skills (in the order picked) and optionally the Zone. */
function setup(chosen, useZone, seed) {
  const state = E.createScenario({ rules, rng: E.createRng(seed), style: STYLE, turn: TURN, stats: STATS, skills: SKILL_IDS, zone: ZONE, mana: MANA });
  const outcomes = chosen.map((id) => [id, E.activateSkill(state, id)]);
  if (useZone) E.activateZone(state);
  return { state, outcomes };
}

function Breakdown({ result }) {
  const parts = result.parts;
  const kept = new Set(result.rolls.map((value, index) => [value, index]).sort((left, right) => right[0] - left[0]).slice(0, result.selected.length).map((entry) => entry[1]));
  const lines = [
    `เต๋าที่เก็บ ${result.selected.join(" + ")} = ${result.baseTotal}`,
    `Speed ×2: +${parts.speedBonus}`, `Power: +${parts.powerBonus}`, `Stamina: +${parts.staminaBonus}`,
    parts.gutBonus > 0 ? `Guts (Phase 3–4): +${parts.gutBonus}` : null,
    parts.flat > 0 ? `โบนัสจากสกิล/Zone ในรอบนี้: +${parts.flat}` : null,
    parts.distanceBonus > 0 ? `ความถนัด: +${parts.distanceBonus}` : null,
  ].filter(Boolean);
  return <div className="tf-combo-result">
    <div className="tf-dice-tray" aria-live="polite">
      {result.rolls.map((value, index) => <span key={index} className={`tf-die${kept.has(index) ? " is-kept" : ""}`}>{value}</span>)}
    </div>
    <p className="training-muted-line">ทอย {result.rolls.length} ลูก เก็บ {result.selected.length} ลูก · เต๋าแต่ละลูกมีค่า {result.diceMin}–{result.diceMax}</p>
    <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
    <div className="tf-pr-total"><span>คะแนนรวมในเทิร์น</span><strong>{result.total}</strong></div>
  </div>;
}

export function ComboLab() {
  const [chosen, setChosen] = useState([]);
  const [useZone, setUseZone] = useState(false);
  const [result, setResult] = useState(null);

  const baseline = useMemo(() => E.averageRoll(setup([], false, 1).state, E.createRng(11), AVERAGE_ROLLS), []);
  const current = useMemo(() => {
    const { state, outcomes } = setup(chosen, useZone, 1);
    return { state, outcomes, average: E.averageRoll(state, E.createRng(11), AVERAGE_ROLLS) };
  }, [chosen, useZone]);

  const baseState = useMemo(() => setup([], false, 1).state, []);
  const you = E.youOf(baseState);
  const rule = rules.dicePreset[STYLE][you.color][baseState.phase];
  const spent = chosen.reduce((sum, id, index) => sum + (current.outcomes[index][1].ok ? skillById[id].cost : 0), 0);
  const activeCount = current.outcomes.filter(([, outcome]) => outcome.ok).length;
  const effective = E.youOf(current.state).buff;

  const toggle = (id) => { setChosen((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id])); setResult(null); };
  const roll = () => setResult(E.previewRoll(current.state, Math.random));
  const reset = () => { setChosen([]); setUseZone(false); setResult(null); };
  const outcomeOf = (id) => current.outcomes.find(([skillId]) => skillId === id)?.[1];

  return <div className="training-lab tf-combo">
    <div className="tf-scenario-chips">
      <span className="training-tag is-style">{STYLE} · Phase {baseState.phase} · เทิร์น {TURN}/8</span>
      <span className="training-tag is-track">ทางตรง</span>
      <span className="training-tag is-gold">คุณเป็น In Pack</span>
      <span className="training-tag is-distance">เต๋าปกติ {rule.d}d kh{rule.kh}</span>
      <span className="training-tag is-turns">Mana {MANA - spent} / {MANA}</span>
    </div>
    <p className="training-muted-line">เลือกสกิลได้หลายตัวในเทิร์นเดียว ตราบที่ผ่านเงื่อนไข มี Mana พอ และไม่อยู่ใน Cooldown เปิด Zone เพิ่มได้อีก 1 ครั้งต่อการแข่ง แล้วกด Run ดูลูกเต๋ากับคะแนน</p>

    <div className="tf-combo-grid">
      {SKILL_IDS.map((id) => {
        const skill = skillById[id];
        const on = chosen.includes(id);
        const outcome = on ? outcomeOf(id) : null;
        const failed = on && outcome && !outcome.ok;
        return <button type="button" key={id} aria-pressed={on} className={`${on ? (failed ? "is-failed" : "is-selected") : ""}`} onClick={() => toggle(id)}>
          <span className="tf-pr-skill-head"><span className="skill-icon-box">{getSkillIcon(skill.icon)}</span><b>{skill.name}</b></span>
          <ul>{effectLines(skill).map((line) => <li key={line}>{line}</li>)}</ul>
          <small>{failed ? outcome.reason : `Mana ${skill.cost}`}</small>
        </button>;
      })}
      <button type="button" aria-pressed={useZone} className={`is-zone${useZone ? " is-selected" : ""}`} onClick={() => { setUseZone((value) => !value); setResult(null); }}>
        <span className="tf-pr-skill-head"><b>Zone</b></span>
        <ul><li>เพิ่มแต้มผลรวม +{ZONE.flat * rules.zoneValue.flat}</li><li>เพิ่มจำนวนลูกเต๋า d/kh +{ZONE.add_dkh}</li></ul>
        <small>ใช้ได้ 1 ครั้งต่อการแข่ง · ไม่เสีย Mana</small>
      </button>
    </div>

    <div className="tf-combo-now" aria-live="polite">
      <span>ในรอบนี้คุณใช้ {activeCount} สกิล{useZone ? " + Zone" : ""}</span>
      <span>เต๋า {rule.d + effective.addD}d kh{rule.kh + effective.addKh} · ขั้นต่ำ/สูงสุด +{effective.cap} · คะแนนเพิ่ม +{effective.flat}</span>
    </div>

    <div className="tf-combo-avg">
      <div><small>ไม่ใช้อะไรเลย (เฉลี่ย {AVERAGE_ROLLS} ครั้ง)</small><strong>{Math.round(baseline)}</strong></div>
      <div className="is-now"><small>ชุดที่เลือก (เฉลี่ย {AVERAGE_ROLLS} ครั้ง)</small><strong>{Math.round(current.average)}</strong><em>{current.average >= baseline ? "▲" : "▼"} {Math.abs(Math.round(current.average - baseline))}</em></div>
    </div>

    <div className="tf-pr-buttons">
      <button type="button" className="training-primary-btn" onClick={roll}>Run (ทอยจริง 1 ครั้ง)</button>
      <button type="button" className="training-text-btn" onClick={reset}><RotateCcw size={14} aria-hidden="true" /> เริ่มใหม่</button>
    </div>
    {result && <Breakdown result={result} />}
    <p className="training-muted-line">ตัวอย่างนี้ใช้สกิลจริงของระบบ (Mana ตั้งไว้ {MANA} เพื่อให้ลองรวมได้ ใช้ได้ 3 สกิล) ผลแบบ "รอบนี้" ใช้กับ Run ถัดไปแล้วหมดไป ค่าเฉลี่ยคำนวณจากการทอยซ้ำด้วยกติกาเดียวกับสนามฝึก</p>
  </div>;
}
