import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import pdf from "pdf-parse/lib/pdf-parse.js";
import { chunkText } from "./lib/chunk.js";
import { embed } from "./lib/gemini.js";
import { addChunks, search, allChunks } from "./lib/store.js";
import { buildTopicMap, loadTopics, generateQuiz } from "./lib/learn.js";
import { createUser, login, seedDemo, requireAuth } from "./lib/auth.js";
import { evaluate, latestReport, buildPlan, progress, explainTopic } from "./lib/analysis.js";

const app = express();
app.use(cors());
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage() });

// 1) Upload syllabus / notes / past paper (PDF or .txt) -> chunk -> embed -> store
app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: "No file uploaded" });
    const text = file.mimetype === "application/pdf"
      ? (await pdf(file.buffer)).text
      : file.buffer.toString("utf8");

    const kind = ["syllabus", "notes", "paper"].includes(req.body.kind) ? req.body.kind : "notes";
    const chunks = chunkText(text, file.originalname, 900, kind !== "paper");
    if (!chunks.length) return res.status(400).json({ error: "No readable text found" });

    const vectors = await embed(chunks.map((c) => `${c.section}\n${c.text}`));
    addChunks(chunks.map((c, i) => ({ ...c, kind, vector: vectors[i] })));
    res.json({ file: file.originalname, kind, chunks: chunks.length });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// 2) Retrieval only (no generation): returns the best-matching chunks + citations
app.post("/api/retrieve", async (req, res) => {
  try {
    const { query, k = 4 } = req.body;
    const [qv] = await embed([query], "RETRIEVAL_QUERY");
    res.json({ results: search(qv, k) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 3) Topic map from syllabus (+ link past-paper questions)
app.post("/api/topics", async (_, res) => {
  try { res.json(await buildTopicMap()); }
  catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});
app.get("/api/topics", (_, res) => res.json(loadTopics() || { topics: [] }));

// 4) Diagnostic quiz grounded in retrieved notes, with citations
app.post("/api/quiz", async (req, res) => {
  try { res.json(await generateQuiz(req.body || {})); }
  catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

// 5) Login (demo: demo@gapfinder.ai / demo123)
seedDemo();
const wrap = (fn) => async (req, res) => {
  try { res.json(await fn(req)); }
  catch (e) { console.error(e); res.status(e.status || 500).json({ error: e.message }); }
};
app.post("/api/register", wrap((req) => { createUser(req.body.email, req.body.password, req.body.name); return login(req.body.email, req.body.password); }));
app.post("/api/login", wrap((req) => login(req.body.email, req.body.password)));

// 6) Student features (login required, data saved per student)
app.post("/api/evaluate", requireAuth, wrap((req) => evaluate(req.user.id, req.body.quizId, req.body.answers)));
app.get("/api/gap-report", requireAuth, wrap((req) => ({ report: latestReport(req.user.id) || [] })));
app.post("/api/plan", requireAuth, wrap((req) => buildPlan(req.user.id, req.body || {})));
app.get("/api/progress", requireAuth, wrap((req) => progress(req.user.id)));
app.post("/api/explain", requireAuth, wrap((req) => explainTopic(req.body.question)));

app.get("/api/stats", (_, res) => res.json({ chunks: allChunks().length }));

app.listen(process.env.PORT || 4000, () => console.log("GapFinder backend running"));
