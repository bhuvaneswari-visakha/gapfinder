import { useState } from "react";
import { api } from "../api.js";

export default function Explain() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  const ask = async (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    const question = q; setQ(""); setBusy(true);
    try { const r = await api("/api/explain", { method: "POST", body: { question } }); setItems((x) => [{ question, ...r }, ...x]); }
    catch (err) { setItems((x) => [{ question, found: false, answer: err.message, citations: [] }, ...x]); }
    setBusy(false);
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>Explain this topic</h2>
        <p className="muted">Answers come only from your uploaded notes. If it isn't in your material, the assistant says so instead of guessing.</p>
        <form className="row" onSubmit={ask}>
          <input className="grow" placeholder="e.g. What is thrashing?" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="primary" disabled={busy}>{busy ? "Searching…" : "Ask"}</button>
        </form>
      </section>
      {items.map((it, i) => (
        <section className={it.found ? "card" : "card notfound"} key={i}>
          <b>{it.question}</b>
          <p>{it.answer}</p>
          {it.citations.map((c) => <div className="tiny" key={c.chunkId}>Source: {c.source} — {c.section}</div>)}
        </section>
      ))}
    </div>
  );
}
