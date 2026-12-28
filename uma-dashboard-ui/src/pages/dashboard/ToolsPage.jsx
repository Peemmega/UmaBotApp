import { useState } from "react";
import { Route, Sparkles } from "lucide-react";
import { Reveal } from "../../components/ui";
import { getWitValue, roundLikePython } from "../../utils/witMana";
import witIcon from "../../assets/icons/Wit.webp";
import "../../styles/toolsPage.css";

const APTITUDES = [
  { rank: "G", modifier: 1.0 },
  { rank: "F", modifier: 1.05 },
  { rank: "E", modifier: 1.1 },
  { rank: "D", modifier: 1.15 },
  { rank: "C", modifier: 1.2 },
  { rank: "B", modifier: 1.25 },
  { rank: "A", modifier: 1.3 },
  { rank: "S", modifier: 1.35 },
];
const DISTANCES = [
  { key: "sprint", label: "Sprint", turns: 8 },
  { key: "mile", label: "Mile", turns: 8 },
  { key: "medium", label: "Medium", turns: 12 },
  { key: "long", label: "Long", turns: 16 },
];
const MAX_WIT = 99;
const PHASES = [1, 2, 3, 4];

const bonusPercent = (modifier) => Math.round((modifier - 1) * 100);

export default function ToolsPage() {
  const [aptitude, setAptitude] = useState("G");
  const [distance, setDistance] = useState("medium");
  // Kept as text so the box can be cleared while typing.
  const [witText, setWitText] = useState("1");
  const wit = Math.min(Math.max(Number.parseInt(witText, 10) || 1, 1), MAX_WIT);

  const { modifier } = APTITUDES.find((item) => item.rank === aptitude) || APTITUDES[0];
  const selectedDistance = DISTANCES.find((item) => item.key === distance) || DISTANCES[2];
  const turns = Array.from({ length: selectedDistance.turns }, (_, index) => index + 1);
  const turnsPerPhase = selectedDistance.turns / PHASES.length;
  const phaseOf = (value) => Math.ceil(value / turnsPerPhase);

  const valueAt = (at) => getWitValue({ wisdom: wit, turn: at, styleModifier: modifier });
  const startValue = valueAt(1);
  const regen = valueAt(2) - startValue;
  // Same as the bot (race_aptitude.py): a Wit reroll is allowed while the base roll is below this.
  const rerollCap = roundLikePython(wit * 25 * modifier);
  // Regeneration only adds, so the last turn holds the most Wit.
  const maxValue = valueAt(selectedDistance.turns);

  return (
    <section className="tools-page" aria-labelledby="tools-title">
      <Reveal as="section" className="wit-calculator" aria-labelledby="tools-title">
        <div className="wit-top">
          <header className="wit-heading">
            <div>
              <span className="wit-heading-kicker">เครื่องมือคำนวณ</span>
              <h1 id="tools-title">เครื่องคิดเลข Wit</h1>
              <p>คำนวณค่า Wisdom ตามระดับ Aptitude และ Turn ของสนาม</p>
            </div>
          </header>

          <div className="wit-result" aria-live="polite">
            <span className="wit-result-caption">Wit สูงสุด · Turn {selectedDistance.turns}</span>
            <strong><img src={witIcon} alt="" />{maxValue}</strong>
            <dl>
              <div><dt>เริ่มต้น</dt><dd>{startValue}</dd></div>
              <div><dt>ฟื้นฟูต่อ turn</dt><dd>+{regen}</dd></div>
              <div><dt>เงื่อนไข Wit Reroll</dt><dd>≤ {rerollCap}</dd></div>
            </dl>
          </div>

          <div className="wit-inputs">
              <ChoiceGroup
                label="ความถนัดสายวิ่ง"
                icon={<Sparkles size={16} />}
                value={aptitude}
                onChange={setAptitude}
                options={APTITUDES.map((item) => ({ value: item.rank, label: item.rank, hint: `+${bonusPercent(item.modifier)}%` }))}
              />
              <ChoiceGroup
                label="สนาม"
                icon={<Route size={16} />}
                value={distance}
                onChange={setDistance}
                options={DISTANCES.map((item) => ({ value: item.key, label: item.label, hint: `${item.turns} Turn` }))}
              />
              <div className="wit-choice">
                <label className="wit-choice-label" htmlFor="wit-value"><img src={witIcon} alt="" />ค่า Wit</label>
                <div className="wit-stepper">
                  <button type="button" aria-label="ลดค่า Wit" disabled={wit <= 1} onClick={() => setWitText(String(wit - 1))}>−</button>
                  <input
                    id="wit-value"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={MAX_WIT}
                    value={witText}
                    onChange={(event) => setWitText(event.target.value.slice(0, 2))}
                    onFocus={(event) => event.target.select()}
                    onBlur={() => setWitText(String(wit))}
                  />
                  <button type="button" aria-label="เพิ่มค่า Wit" disabled={wit >= MAX_WIT} onClick={() => setWitText(String(wit + 1))}>+</button>
                </div>
              </div>
          </div>
        </div>

        <h2 className="wit-table-title">ค่า Wit {wit} ในแต่ละ Turn</h2>
        <div className="wit-table-wrap">
          <table className="wit-table">
            <tbody>
              {PHASES.map((phase) => (
                <tr key={phase}>
                  <th scope="row" className={`wit-phase phase-${phase}`}>Phase {phase}</th>
                  {turns.filter((value) => phaseOf(value) === phase).map((value) => (
                    <td key={value}>
                      <small>Turn {value}</small>
                      <b>{valueAt(value)}</b>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}

function ChoiceGroup({ label, icon, value, options, onChange }) {
  return (
    <div className="wit-choice">
      <span className="wit-choice-label">{icon}{label}</span>
      <div className="wit-choice-options" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={option.value === value ? "is-active" : ""}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            <b>{option.label}</b>
            {option.hint ? <small>{option.hint}</small> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
