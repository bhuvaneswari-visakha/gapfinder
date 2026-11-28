import { useState, useEffect } from "react";
import { api } from "../api.js";

const LABEL = { weak: "Weak", medium: "Medium", strong: "Strong", untested: "Not tested" };

export default function Report({ result, goPlan, goQuiz }) {
  const [saved, setSaved] = useState(null);
  useEffect(() => { if (!result) api("/api/gap-report").then((d) => setSaved(d.report)).catch(() => {}); }, [result]);

  const report = result?.gapReport || saved;
  if (!report || report.length === 0)
    return <section className="card"><h2>Gap report</h2><p className="muted">No report yet. Take a diagnostic quiz first.</p><button className="primary" onClick={goQuiz}>Go to quiz</button></section>;

  const order = { weak: 0, medium: 1, untested: 2, strong: 3 };
  const sorted = [...report].sort((a, b) => order[a.status] - order[b.status]);

  return (
    <div className="stack">
      {result && (
        <section className="card score">
          <div className="big">{result.percent}%</div>
          <div><b>{result.score} of {result.total} correct</b><div className="muted">Your gap report below shows where to focus.</div></div>
          <button className="primary" onClick={goPlan}>Build my revision plan →</button>
        </section>
      )}
      <section className="card">
        <h2>Gap report</h2>
        <div className="legend"><span className="dot weak" />Weak below 50%<span className="dot medium" />Medium 50 to 75%<span className="dot strong" />Strong 75% and above</div>
        {sorted.map((r) => (
          <div className={`gap ${r.status}`} key={r.topicId}>
            <div className="gaphead">
              <b><span className={`dot ${r.status}`} />{r.name}</b>
              <span className="pill">{LABEL[r.status]}{r.mastery !== null && ` · ${Math.round(r.mastery * 100)}%`}</span>
            </div>
            <div className="bar"><div style={{ width: `${Math.round((r.mastery ?? 0) * 100)}%` }} /></div>
            <div className="muted">{r.reason}</div>
            {r.examCount > 0 && <div className="tiny">Appears in {r.examCount} past-paper question(s)</div>}
          </div>
        ))}
      </section>

      {result && (
        <section className="card">
          <h2>Answer review</h2>
          {result.detail.map((d) => (
            <div className={d.correct ? "review ok" : "review bad"} key={d.qid}>
              <div><b><span className="verdict">{d.correct ? "Correct" : "Incorrect"}</span>{d.question}</b></div>
              {!d.correct && <div>Your answer: {d.chosen === null ? "—" : d.options[d.chosen]}</div>}
              <div>Correct answer: {d.options[d.correctIndex]}</div>
              <div className="muted">{d.explanation}</div>
              <div className="tiny">Source: {d.citation.source} — {d.citation.section}</div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
