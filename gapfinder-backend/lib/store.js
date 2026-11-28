import fs from "fs";
const FILE = "data/chunks.json";
fs.mkdirSync("data", { recursive: true });

let chunks = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : [];
const save = () => fs.writeFileSync(FILE, JSON.stringify(chunks));

export function addChunks(newChunks) {
  chunks = chunks.filter((c) => !newChunks.some((n) => n.source === c.source));
  chunks.push(...newChunks);
  save();
}

export const allChunks = () => chunks;
export const chunksByKind = (kind) => chunks.filter((c) => c.kind === kind);

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const norm = (a) => Math.sqrt(dot(a, a));
const cosine = (a, b) => dot(a, b) / (norm(a) * norm(b));

// Retrieval step. `filter` lets us search only notes/textbook (not syllabus or papers)
export function search(queryVec, k = 4, filter = () => true) {
  return chunks
    .filter(filter)
    .map((c) => ({ ...c, score: cosine(queryVec, c.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(({ vector, ...rest }) => rest);
}
