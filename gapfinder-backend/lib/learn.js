import fs from "fs";
import { embed, generateJSON } from "./gemini.js";
import { chunksByKind, search } from "./store.js";
import { readJSON, writeJSON } from "./db.js";

const TOPICS_FILE = "data/topics.json";
fs.mkdirSync("data", { recursive: true });
const MIN_SCORE = Number(process.env.MIN_SCORE || 0.4);

export const loadTopics = () =>
  fs.existsSync(TOPICS_FILE) ? JSON.parse(fs.readFileSync(TOPICS_FILE, "utf8")) : null;

// ---------- TOPIC MAP ----------
export async function buildTopicMap() {
  const syl = chunksByKind("syllabus");
  if (!syl.length) throw new Error("Upload a syllabus first (kind=syllabus)");
  const syllabusText = syl.map((c) => `${c.section}\n${c.text}`).join("\n").slice(0, 12000);

  const topics = await generateJSON(
    `Read this syllabus and return a JSON array of topics.
Each item: {"id":"t1","name":"...","subtopics":["..."]}. Use ids t1, t2, ...
Base it ONLY on the syllabus text.

SYLLABUS:
${syllabusText}`
  );

  // Link past-paper questions to topics (gives exam weight)
  let paperQuestions = [];
  const papers = chunksByKind("paper");
  if (papers.length) {
    const paperText = papers.map((c) => c.text).join("\n").slice(0, 12000);
    paperQuestions = await generateJSON(
      `Topics: ${JSON.stringify(topics.map((t) => ({ id: t.id, name: t.name })))}
Extract each exam question from this past paper and map it to the best topic id.
Return a JSON array: [{"question":"...","topicId":"t1"}]. Use only the given topic ids.

PAPER:
${paperText}`
    );
  }

  const valid = new Set(topics.map((t) => t.id));
  paperQuestions = paperQuestions.filter((q) => valid.has(q.topicId));
  const total = paperQuestions.length || 1;
  const mapped = topics.map((t) => {
    const n = paperQuestions.filter((q) => q.topicId === t.id).length;
    return { ...t, examCount: n, examWeight: n / total };
  });

  const result = { topics: mapped, paperQuestions };
  fs.writeFileSync(TOPICS_FILE, JSON.stringify(result, null, 2));
  return result;
}

// ---------- GROUNDED QUIZ ----------
const QF = "data/quizzes.json";
const quizzes = new Map(Object.entries(readJSON(QF, {}))); // quizId -> questions WITH answers (server-side only)

export async function generateQuiz({ topicIds, perTopic = 2 } = {}) {
  const map = loadTopics();
  if (!map) throw new Error("Build the topic map first (POST /api/topics)");
  const topics = map.topics.filter((t) => !topicIds || topicIds.includes(t.id));
  perTopic = Math.min(Math.max(Math.round(Number(perTopic)) || 2, 1), 4);

  // RETRIEVAL (embeddings): find source passages in the student's notes for every topic
  const vecs = await embed(topics.map((t) => `${t.name}: ${t.subtopics.join(", ")}`), "RETRIEVAL_QUERY");
  const covered = [], notCovered = [];
  topics.forEach((t, i) => {
    const hits = search(vecs[i], 4, (c) => c.kind === "notes").filter((h) => h.score >= MIN_SCORE);
    if (hits.length) covered.push({ topic: t, hits }); else notCovered.push(t.name);
  });

  const questions = [];
  if (covered.length) {
    // GENERATION: ONE call; the model sees only the retrieved passages, grouped by topic
    const context = covered.map(({ topic, hits }) =>
      `### TOPIC ${topic.id}: ${topic.name}\n` + hits.map((h) => `[${h.id}] (${h.source} - ${h.section})\n${h.text}`).join("\n\n")
    ).join("\n\n");
    const generated = await generateJSON(
      `You write exam questions. Use ONLY the context under each topic heading, not outside knowledge.
Write ${perTopic} multiple-choice questions for EACH topic below.
Return a JSON array: [{"topicId":"t1","question":"...","options":["A","B","C","D"],"correctIndex":0,"chunkId":"<id from THAT topic's context>","explanation":"why the answer is right, based on the context"}]
Every question must be answerable from its topic's context and cite the chunkId it used.

${context}`);

    // VALIDATION: reject anything that cites a passage that wasn't retrieved for that topic
    const hitsByTopic = new Map(covered.map((c) => [c.topic.id, new Map(c.hits.map((h) => [h.id, h]))]));
    const nameById = new Map(topics.map((t) => [t.id, t.name]));
    const counts = {};
    for (const g of Array.isArray(generated) ? generated : generated.questions || []) {
      const src = hitsByTopic.get(g.topicId)?.get(g.chunkId);
      const ok = src && Array.isArray(g.options) && g.options.length === 4 &&
        Number.isInteger(g.correctIndex) && g.correctIndex >= 0 && g.correctIndex < 4;
      if (!ok) continue;
      counts[g.topicId] = (counts[g.topicId] || 0) + 1;
      if (counts[g.topicId] > perTopic) continue;
      questions.push({
        qid: `${g.topicId}-${questions.length + 1}`,
        topicId: g.topicId, topicName: nameById.get(g.topicId),
        question: g.question, options: g.options, correctIndex: g.correctIndex,
        explanation: g.explanation, sourceText: src.text,
        citation: { source: src.source, section: src.section, chunkId: src.id },
      });
    }
  }

  const quizId = `quiz_${Date.now()}`;
  quizzes.set(quizId, questions);
  writeJSON(QF, Object.fromEntries(quizzes));
  const publicQs = questions.map(({ correctIndex, explanation, sourceText, ...rest }) => rest);
  return { quizId, questions: publicQs, notCovered };
}

export const getQuiz = (id) => quizzes.get(id);
