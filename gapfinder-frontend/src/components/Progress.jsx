import { useState, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "recharts";
import { api } from "../api.js";

const COLORS = ["#b42318", "#b54708", "#067647", "#3b5bdb", "#0e7490", "#7c3aed", "#64748b"];

export default function Progress() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/api/progress").then(setD).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="error">{err}</div>;
  if (!d) return <div className="busy"><span className="spin" />Loading</div>;
  if (!d.attempts.length) return <section className="card"><h2>Progress</h2><p className="muted">Take a quiz to start tracking your progress.</p></section>;

  const rows = d.attempts.map((a) => ({ name: `Attempt ${a.attempt}`, Overall: a.percent, ...Object.fromEntries(d.topics.map((t) => [t.name, a.topics[t.id] ?? null])) }));
  const first = d.attempts[0].percent, last = d.attempts[d.attempts.length - 1].percent;

  return (
    <div className="stack">
      <section className="card">
        <h2>Progress across attempts</h2>
        <p className="muted">{d.attempts.length} attempt(s) · overall {first}% → {last}%</p>
        <div style={{ width: "100%", height: 340 }}>
          <ResponsiveContainer>
            <LineChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" /><YAxis domain={[0, 100]} unit="%" /><Tooltip /><Legend />
              <Line type="monotone" dataKey="Overall" stroke="#0f2a43" strokeWidth={3} connectNulls />
              {d.topics.map((t, i) => <Line key={t.id} type="monotone" dataKey={t.name} stroke={COLORS[i % COLORS.length]} connectNulls />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="card">
        <h2>Attempt history</h2>
        {d.attempts.map((a) => <div key={a.attempt} className="hist">Attempt {a.attempt} · {new Date(a.at).toLocaleString()} · <b>{a.score}/{a.total} ({a.percent}%)</b></div>)}
      </section>
    </div>
  );
}
