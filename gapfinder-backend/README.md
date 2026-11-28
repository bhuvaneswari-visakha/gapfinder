# GapFinder backend (step 1: ingestion + retrieval)

```bash
npm install
cp .env.example .env     # add your GEMINI_API_KEY
npm run dev
```

Test:
```bash
curl -F "file=@syllabus.pdf" http://localhost:4000/api/upload
curl -X POST http://localhost:4000/api/retrieve -H "Content-Type: application/json" \
  -d '{"query":"What is a deadlock?","k":3}'
```
Retrieval = `/api/retrieve` (no LLM text generation). Generation will be added in later steps and will only receive retrieved chunks.
