import { useState } from "react";
import { api } from "../api.js";

export default function Plan({ plan, setPlan }) {
  const [days, setDays] = useState(plan?.days || 5);
  const [hours, setHours] = useState(plan?.hoursPerDay || 2);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const make = async () => {
    setBusy(true); setErr("");
    try { setPlan(await api("/api/plan", { method: "POST", body: { days: Number(days), hoursPerDay: Number(hours) } })); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>Personalized revision plan</h2>
        <p className="muted">Weakest and most exam-important topics come first. The plan updates itself every time you take another quiz.</p>
        <div className="row">
          <label>Days available <input type="number" min="1" max="30" value={days} onChange={(e) => setDays(e.target.value)} /></label>
          <label>Hours per day <input type="number" min="0.5" max="12" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <button className="primary" disabled={busy} onClick={make}>{busy ? "Planning…" : plan ? "Update plan" : "Create plan"}</button>
        </div>
        {err && <div className="error">{err}</div>}
      </section>

      {plan && (
        <>
          <section className="card">
            <h2>Priority order</h2>
            {plan.priorities.map((p, i) => (
              <div className="prio" key={p.topicId}>
                <div className="num">{i + 1}</div>
                <div>
                  <b>{p.name}</b> <span className="pill">{p.minutes} min</span> <span className={`pill s-${p.status}`}>{p.status}</span>
                  <div className="muted">{p.reason}</div>
                  {p.readings?.length > 0 && <div className="tiny">Revise: {p.readings.join(" · ")}</div>}
                </div>
              </div>
            ))}
          </section>
          <section className="card">
            <h2>Day-by-day schedule</h2>
            <div className="grid">
              {plan.schedule.map((d) => (
                <div className="topic" key={d.day}>
                  <b>Day {d.day}</b>
                  <ul>{d.items.map((it, i) => <li key={i}>{it.name} — {it.minutes} min</li>)}</ul>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
