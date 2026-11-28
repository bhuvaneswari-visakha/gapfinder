import { useState } from "react";
import { api } from "../api.js";

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("demo@gapfinder.ai");
  const [password, setPassword] = useState("demo123");
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = await api(mode === "login" ? "/api/login" : "/api/register", { method: "POST", body: { email, password, name } });
      localStorage.setItem("gf_token", r.token);
      localStorage.setItem("gf_user", JSON.stringify(r.user));
      onLogin(r.user);
    } catch (e2) { setErr(e2.message); }
    setBusy(false);
  };

  return (
    <div className="auth">
      <section className="auth-hero">
        <div className="brand light">GapFinder<span>AI</span></div>
        <h1>Study what you do not know yet.</h1>
        <p>Upload your syllabus, notes and past papers. GapFinder tests you from your own material, finds your weak topics, and builds a revision plan that adapts as you improve.</p>
        <ul>
          <li>Questions grounded in your notes, with citations</li>
          <li>A diagnosis of weak, medium and strong topics</li>
          <li>A plan that updates after every attempt</li>
        </ul>
      </section>
      <section className="auth-form">
        <form onSubmit={submit}>
          <h2>{mode === "login" ? "Sign in" : "Create your account"}</h2>
          <p className="muted">{mode === "login" ? "Welcome back." : "It takes a few seconds."}</p>
          {mode === "register" && <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>}
          <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
          {err && <div className="error">{err}</div>}
          <button className="primary wide" disabled={busy}>{busy ? "Please wait" : mode === "login" ? "Sign in" : "Create account"}</button>
          <button type="button" className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "New here? Create an account" : "Already registered? Sign in"}
          </button>
          <div className="demo">Demo account: <b>demo@gapfinder.ai</b> / <b>demo123</b></div>
        </form>
      </section>
    </div>
  );
}
