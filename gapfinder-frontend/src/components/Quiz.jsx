import { useState } from "react";
import { api } from "../api.js";

export default function Quiz({ onDone }) {
  const [perTopic, setPer] = useState(2);
  const [quiz, setQuiz] = useState(null);
  const [ans, setAns] = useState({});
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  const generate = async () => {
    setBusy("Retrieving passages from your notes and generating questions…"); setErr(""); setAns({});
    try { setQuiz(await api("/api/quiz", { method: "POST", body: { perTopic } })); } catch (e) { setErr(e.message); }
    setBusy("");
  };

  const submit = async () => {
    setBusy("Grading your answers and analysing your gaps…"); setErr("");
    try {
      const r = await api("/api/evaluate", { method: "POST", body: { quizId: quiz.quizId, answers: ans } });
      setQuiz(null);
      onDone(r);
    } catch (e) { setErr(e.message); }
    setBusy("");
  };

  const answered = quiz ? quiz.questions.filter((q) => ans[q.qid] !== undefined).length : 0;

  return (
    <div className="stack">
      {!quiz && (
        <section className="card">
          <h2>Diagnostic quiz</h2>
          <p className="muted">Questions are generated only from passages retrieved from your own notes, and each one cites its source section.</p>
          <div className="row">
            <label>Questions per topic
              <select value={perTopic} onChange={(e) => setPer(Number(e.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <button className="primary" disabled={!!busy} onClick={generate}>Generate quiz</button>
          </div>
        </section>
      )}
      {busy && <div className="busy"><span className="spin" />{busy}</div>}
      {err && <div className="error">{err}</div>}
      {quiz && (
        <>
          {quiz.notCovered?.length > 0 && <div className="warn">Not enough material found for: {quiz.notCovered.join(", ")}. Upload more notes to cover these topics.</div>}
          {quiz.questions.length === 0 && <div className="warn">No questions could be generated. Make sure notes are uploaded.</div>}
          {quiz.questions.map((q, i) => (
            <section className="card" key={q.qid}>
              <div className="qhead"><span className="pill">{q.topicName}</span><span className="muted">Question {i + 1} of {quiz.questions.length}</span></div>
              <h3>{q.question}</h3>
              {q.options.map((o, idx) => (
                <label key={idx} className={ans[q.qid] === idx ? "opt sel" : "opt"}>
                  <input type="radio" name={q.qid} checked={ans[q.qid] === idx} onChange={() => setAns({ ...ans, [q.qid]: idx })} /> {o}
                </label>
              ))}
            </section>
          ))}
          {quiz.questions.length > 0 && (
            <div className="sticky">
              <span>{answered} / {quiz.questions.length} answered</span>
              <button className="primary" disabled={!!busy} onClick={submit}>Submit &amp; get my gap report</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
