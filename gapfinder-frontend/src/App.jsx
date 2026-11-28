import { useState, useEffect } from "react";
import Login from "./components/Login.jsx";
import Materials from "./components/Materials.jsx";
import Quiz from "./components/Quiz.jsx";
import Report from "./components/Report.jsx";
import Plan from "./components/Plan.jsx";
import Progress from "./components/Progress.jsx";
import Explain from "./components/Explain.jsx";
import How from "./components/How.jsx";

const FLOW = [
  ["materials", "Study material", "1", "Upload your syllabus, notes and past papers.", "Study material"],
  ["quiz", "Diagnostic quiz", "2", "Questions generated only from your own notes, each with a source.", "Diagnostic quiz"],
  ["report", "Gap report", "3", "Where you are weak, medium and strong, and why.", "Gap report"],
  ["plan", "Revision plan", "4", "A prioritized plan that fits the time you have.", "Revision plan"],
  ["progress", "Progress", "5", "Your improvement across attempts.", "Progress"],
];
const MORE = [
  ["ask", "Ask your notes", "Answers drawn only from your uploaded material.", "Ask your notes"],
  ["how", "How it works", "Where retrieval and generation are used, and how they are kept apart.", "How it works"],
];

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem("gf_user") || "null"));
  const [tab, setTab] = useState("materials");
  const [result, setResult] = useState(null);
  const [plan, setPlan] = useState(null);

  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener("gf-logout", out);
    return () => window.removeEventListener("gf-logout", out);
  }, []);

  const logout = () => { localStorage.removeItem("gf_token"); localStorage.removeItem("gf_user"); setUser(null); setResult(null); setPlan(null); };
  const onQuizDone = (r) => { setResult(r); if (r.plan) setPlan(r.plan); setTab("report"); };

  if (!user) return <Login onLogin={setUser} />;

  const current = FLOW.find((f) => f[0] === tab) || MORE.find((m) => m[0] === tab);
  const title = current[current.length - 1];
  const subtitle = FLOW.find((f) => f[0] === tab) ? current[3] : current[2];

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">GapFinder<span>AI</span></div>
        <div className="tagline">Study diagnostics</div>
        <div className="navlabel">Workflow</div>
        <nav>
          {FLOW.map(([id, label, n]) => (
            <button key={id} className={tab === id ? "nav active" : "nav"} onClick={() => setTab(id)}>
              <span className="step">{n}</span>{label}
            </button>
          ))}
        </nav>
        <div className="navlabel">Resources</div>
        <nav>
          {MORE.map(([id, label]) => (
            <button key={id} className={tab === id ? "nav active" : "nav"} onClick={() => setTab(id)}>
              <span className="step minor" />{label}
            </button>
          ))}
        </nav>
        <div className="user">
          <div className="avatar">{(user.name || "S")[0].toUpperCase()}</div>
          <div><div className="uname">{user.name}</div><button className="link" onClick={logout}>Sign out</button></div>
        </div>
      </aside>

      <main className="content">
        <div className="pagehead">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {tab === "materials" && <Materials goQuiz={() => setTab("quiz")} />}
        {tab === "quiz" && <Quiz onDone={onQuizDone} />}
        {tab === "report" && <Report result={result} goPlan={() => setTab("plan")} goQuiz={() => setTab("quiz")} />}
        {tab === "plan" && <Plan plan={plan} setPlan={setPlan} />}
        {tab === "progress" && <Progress key={result?.attemptId} />}
        {tab === "ask" && <Explain />}
        {tab === "how" && <How />}
      </main>
    </div>
  );
}
