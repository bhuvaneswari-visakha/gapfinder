import { embed, generateJSON } from "./gemini.js";
import { search } from "./store.js";
import { loadTopics, getQuiz } from "./learn.js";
import { readJSON, writeJSON } from "./db.js";

const ATTEMPTS = "data/attempts.json";
const PLANS = "data/plans.json";
const MIN_SCORE = Number(process.env.MIN_SCORE || 0.4);
const statusOf = (m) => (m >= 0.75 ? "strong" : m >= 0.5 ? "medium" : "weak");

export const userAttempts = (uid) => readJSON(ATTEMPTS, []).filter((a) => a.userId === uid);

// ---------- GAP ANALYSIS (pure code: numbers come from quiz results, not from the LLM) ----------
// Later attempts count more (weight 1.5^i), so the report moves as the student improves.
export function computeGap(attempts, topics) {
  return topics.map((t) => {
    let num = 0, den = 0, correct = 0, total = 0, latest = null;
    attempts.forEach((a, i) => {
      const r = a.results.find((x) => x.topicId === t.id);
      if (!r) return;
      const w = Math.pow(1.5, i);
      num += w * (r.correct / r.total); den += w;
      correct += r.correct; total += r.total;
      latest = { correct: r.correct, total: r.total };
    });
    const tested = den > 0;
    const mastery = tested ? num / den : null;
    return {
      topicId: t.id, name: t.name, examCount: t.examCount || 0, examWeight: t.examWeight || 0,
      tested, mastery, status: tested ? statusOf(mastery) : "untested",
      correct, total, latest,
    };
  });
}

// ---------- EVALUATE ANSWERS ----------
export async function evaluate(userId, quizId, answers) {
  const qs = getQuiz(quizId);
  if (!qs) throw new Error("Quiz not found (generate a new quiz)");

  // Right/wrong is decided by code
  const graded = qs.map((q) => {
    const chosen = Number.isInteger(answers?.[q.qid]) ? answers[q.qid] : null;
    return { ...q, chosen, correct: chosen === q.correctIndex };
  });
  const byTopic = {};
  for (const g of graded) {
    byTopic[g.topicId] ??= { topicId: g.topicId, correct: 0, total: 0 };
    byTopic[g.topicId].total++;
    if (g.correct) byTopic[g.topicId].correct++;
  }
  const results = Object.values(byTopic);
  const score = graded.filter((g) => g.correct).length;

  const all = readJSON(ATTEMPTS, []);
  const attempt = { id: `a${Date.now()}`, userId, at: new Date().toISOString(), quizId, score, total: graded.length, results };
  const mine = [...all.filter((a) => a.userId === userId), attempt];
  const topics = loadTopics()?.topics || [];
  const report = computeGap(mine, topics);          // numbers: pure code
  const prev = mine.length > 1 ? mine[mine.length - 2].gapReport || [] : [];

  // GENERATION (single call): explain wrong answers + one-line reason per weak/medium topic
  const wrong = graded.filter((g) => !g.correct);
  const inThis = new Set(results.map((r) => r.topicId));
  const need = report.filter((r) => inThis.has(r.topicId) && r.status !== "strong").map((r) => ({
    topicId: r.topicId, topic: r.name, correct: r.latest.correct, total: r.latest.total,
    missedQuestions: wrong.filter((w) => w.topicId === r.topicId).map((w) => w.question),
  }));
  let llm = {};
  if (wrong.length || need.length) {
    try {
      llm = await generateJSON(
        `Use ONLY the data given. Do two things.
1) "explanations": for each question below, 1-2 sentences on why the student's choice is wrong and why the correct option is right, using only its source text. Map qid to text.
2) "reasons": for each topic below, ONE sentence on why it is rated weak/medium: how many were missed and which concept seems to be the problem. Map topicId to text.
Return JSON: {"explanations":{},"reasons":{}}
QUESTIONS: ${JSON.stringify(wrong.map((g) => ({
          qid: g.qid, question: g.question,
          studentChose: g.chosen === null ? "(no answer)" : g.options[g.chosen],
          correctOption: g.options[g.correctIndex], source: g.sourceText })))}
TOPICS: ${JSON.stringify(need)}`);
    } catch (e) { console.warn("[evaluate] using fallback explanations:", e.message); }
  }

  const detail = graded.map((g) => ({
    qid: g.qid, topicId: g.topicId, topicName: g.topicName, question: g.question, options: g.options,
    chosen: g.chosen, correctIndex: g.correctIndex, correct: g.correct, citation: g.citation,
    explanation: g.correct ? g.explanation : llm.explanations?.[g.qid] || g.explanation,
  }));
  const prevReason = new Map(prev.map((r) => [r.topicId, r.reason]));
  const gapReport = report.map((r) => ({
    ...r,
    reason: r.status === "untested" ? "Not covered by any quiz yet."
      : (inThis.has(r.topicId) && llm.reasons?.[r.topicId]) || (!inThis.has(r.topicId) && prevReason.get(r.topicId))
        || `You answered ${r.latest.correct} of ${r.latest.total} correctly in your latest attempt.`,
  }));

  Object.assign(attempt, { detail, gapReport });
  all.push(attempt);
  writeJSON(ATTEMPTS, all);

  // Plan updates itself if the student already set their study time
  const saved = readJSON(PLANS, {})[userId];
  const plan = saved ? await buildPlan(userId, saved) : null;

  return { attemptId: attempt.id, score, total: detail.length, percent: Math.round((score / detail.length) * 100), detail, gapReport, plan };
}

export function latestReport(userId) {
  const a = userAttempts(userId);
  return a.length ? a[a.length - 1].gapReport : null;
}

// ---------- REVISION PLAN ----------
// priority = (1 - mastery) x exam importance. Strong topics get only a light review slot.
export function makePlan(report, days, hoursPerDay) {
  const n = report.length || 1;
  const scored = report.map((r) => {
    const m = r.tested ? r.mastery : 0.5;
    const boost = 0.5 + 0.5 * (r.examWeight * n); // average topic = 1
    return { ...r, priority: Math.max(r.status === "strong" ? 0.05 : 0.1, (1 - m) * boost) };
  }).sort((a, b) => b.priority - a.priority);

  const budget = days * hoursPerDay * 60;
  const sum = scored.reduce((s, r) => s + r.priority, 0) || 1;
  const items = scored.map((r) => ({ ...r, minutes: Math.max(10, Math.round(((r.priority / sum) * budget) / 5) * 5) }));

  const schedule = Array.from({ length: days }, (_, i) => ({ day: i + 1, items: [], left: hoursPerDay * 60 }));
  let d = 0;
  for (const it of items) {
    let rem = it.minutes;
    while (rem > 0 && d < days) {
      const take = Math.min(rem, schedule[d].left);
      if (take > 0) { schedule[d].items.push({ topicId: it.topicId, name: it.name, minutes: take }); schedule[d].left -= take; rem -= take; }
      if (schedule[d].left <= 0) d++;
    }
  }
  return {
    priorities: items.map((r) => ({ topicId: r.topicId, name: r.name, status: r.status, reason: r.reason, minutes: r.minutes, priority: Number(r.priority.toFixed(2)) })),
    schedule: schedule.map(({ left, ...s }) => s),
  };
}

export async function buildPlan(userId, { days = 5, hoursPerDay = 2 } = {}) {
  const report = latestReport(userId);
  if (!report) throw new Error("Take a quiz first - the plan is built from your gap report");
  days = Math.min(Math.max(Math.round(days), 1), 30);
  hoursPerDay = Math.min(Math.max(Number(hoursPerDay), 0.5), 12);
  const plan = makePlan(report, days, hoursPerDay);

  // RETRIEVAL: point each topic to the exact sections of the student's notes
  const topics = loadTopics().topics;
  const qs = plan.priorities.map((p) => { const t = topics.find((x) => x.id === p.topicId); return `${t.name}: ${t.subtopics.join(", ")}`; });
  const vecs = await embed(qs, "RETRIEVAL_QUERY");
  plan.priorities.forEach((p, i) => {
    p.readings = search(vecs[i], 2, (c) => c.kind === "notes").filter((h) => h.score >= MIN_SCORE).map((h) => `${h.source} - ${h.section}`);
  });

  const saved = readJSON(PLANS, {});
  saved[userId] = { days, hoursPerDay };
  writeJSON(PLANS, saved);
  return { days, hoursPerDay, ...plan };
}

// ---------- PROGRESS DASHBOARD ----------
export function progress(userId) {
  const topics = loadTopics()?.topics || [];
  return {
    topics: topics.map((t) => ({ id: t.id, name: t.name })),
    attempts: userAttempts(userId).map((a, i) => ({
      attempt: i + 1, at: a.at, score: a.score, total: a.total, percent: Math.round((a.score / a.total) * 100),
      topics: Object.fromEntries(a.results.map((r) => [r.topicId, Math.round((r.correct / r.total) * 100)])),
    })),
  };
}

// ---------- EXPLAIN-THIS-TOPIC (answers only from uploaded notes) ----------
export async function explainTopic(question) {
  const [qv] = await embed([question], "RETRIEVAL_QUERY");
  const hits = search(qv, 4, (c) => c.kind === "notes").filter((h) => h.score >= MIN_SCORE);
  if (!hits.length) return { found: false, answer: "I couldn't find this in your uploaded material.", citations: [] };
  const ctx = hits.map((h) => `[${h.id}] (${h.source} - ${h.section})\n${h.text}`).join("\n\n");
  const r = await generateJSON(
    `Answer the student's question using ONLY the context. If the context does not contain the answer, return {"found":false}.
Otherwise return {"found":true,"answer":"clear explanation","chunkIds":["ids you used"]}.
QUESTION: ${question}

CONTEXT:
${ctx}`);
  if (!r.found) return { found: false, answer: "I couldn't find this in your uploaded material.", citations: [] };
  const byId = new Map(hits.map((h) => [h.id, h]));
  const citations = (r.chunkIds || []).filter((id) => byId.has(id)).map((id) => ({ source: byId.get(id).source, section: byId.get(id).section, chunkId: id }));
  return { found: citations.length > 0, answer: r.answer, citations };
}
