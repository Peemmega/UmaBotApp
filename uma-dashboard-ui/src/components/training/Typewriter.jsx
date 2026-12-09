/** @jsxImportSource @stat-icons */
const runClass = (run) => [run.mark ? `tf-em is-${run.mark}` : "", run.term ? "tf-term" : ""].filter(Boolean).join(" ") || undefined;

function ShownRuns({ runs, onTerm }) {
  return runs.map((run, index) => {
    if (!run.term || !onTerm) return <span key={index} className={runClass(run)}>{run.text}</span>;
    const open = (event) => { event.stopPropagation(); onTerm(run.term); };
    return <span key={index} className={runClass(run)} role="button" tabIndex={0} onClick={open}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(event); } }}>{run.text}</span>;
  });
}

/* Animated paragraphs. The unrevealed remainder stays in the layout (transparent, hidden from assistive tech)
   so the bubble never changes size while typing. Revealed glossary keywords are clickable. */
export function TypedLines({ parts, lines, onTerm }) {
  return <div className="tf-typed">
    {parts.map((part, index) => <p key={lines[index]}>
      <ShownRuns runs={part.shown} onTerm={onTerm} />
      <span className="tf-typed-rest" aria-hidden="true">{part.rest.map((run, runIndex) => <span key={runIndex} className={runClass(run)}>{run.text}</span>)}</span>
    </p>)}
  </div>;
}
