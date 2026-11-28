import { useState, useEffect } from "react";
import { api } from "../api.js";

export default function Materials({ goQuiz }) {
  const [kind, setKind] = useState("syllabus");
  const [file, setFile] = useState(null);
  const [log, setLog] = useState([]);
  const [topics, setTopics] = useState([]);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => { api("/api/topics").then((d) => setTopics(d.topics || [])).catch(() => {}); }, []);

  const upload = async (f, k) => {
    const fd = new FormData();
    fd.append("kind", k); // kind must come before the file
    fd.append("file", f);
    const r = await api("/api/upload", { method: "POST", form: fd });
    setLog((l) => [...l, `${r.file} (${r.kind}) → ${r.chunks} chunks indexed`]);
  };

  const run = async (label, fn) => {
    setBusy(label); setErr("");
    try { await fn(); } catch (e) { setErr(e.message); }
    setBusy("");
  };

  const buildMap = async () => { const d = await api("/api/topics", { method: "POST" }); setTopics(d.topics); };

  const loadSample = () => run("Loading sample Operating Systems material…", async () => {
    for (const [name, k] of [["syllabus", "syllabus"], ["notes", "notes"], ["paper", "paper"]]) {
      const blob = await (await fetch(`/sample/${name}.txt`)).blob();
      await upload(new File([blob], `${name}.txt`, { type: "text/plain" }), k);
    }
    await buildMap();
  });

  return (
    <div className="stack">
      <section className="card">
        <h2>Upload your study material</h2>
        <p className="muted">Syllabus, notes/textbook chapters and past papers (PDF or text). Everything the AI uses comes from these files.</p>
        <div className="row">
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="syllabus">Syllabus</option>
            <option value="notes">Notes / textbook</option>
            <option value="paper">Past paper</option>
          </select>
          <input type="file" accept=".pdf,.txt" onChange={(e) => setFile(e.target.files[0])} />
          <button className="primary" disabled={!file || !!busy} onClick={() => run("Reading and indexing…", async () => { await upload(file, kind); setFile(null); })}>Upload</button>
        </div>
        <div className="row">
          <button disabled={!!busy} onClick={loadSample}>Load sample data (one click)</button>
          <button disabled={!!busy} onClick={() => run("Building topic map from syllabus…", buildMap)}>Build topic map</button>
        </div>
        {busy && <div className="busy"><span className="spin" />{busy}</div>}
        {err && <div className="error">{err}</div>}
        {log.length > 0 && <ul className="log">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      </section>

      {topics.length > 0 && (
        <section className="card">
          <h2>Topic map</h2>
          <p className="muted">Built from your syllabus. “In exams” shows how many past-paper questions map to each topic.</p>
          <div className="grid">
            {topics.map((t) => (
              <div className="topic" key={t.id}>
                <b>{t.name}</b>
                <span className="pill">{t.examCount ?? 0} in exams</span>
                <ul>{t.subtopics.map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            ))}
          </div>
          <button className="primary" onClick={goQuiz}>Take the diagnostic quiz →</button>
        </section>
      )}
    </div>
  );
}
