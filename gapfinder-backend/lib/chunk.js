// Split text into chunks that remember which section they came from (for citations).
const HEADING = /^\s*((chapter|unit|module|section|topic)\s+[\w.-]+.*|\d+(\.\d+)*\.?\s+[A-Z][^\n]{2,80})\s*$/i;

export function chunkText(text, source, maxLen = 900, detectHeadings = true) {
  const lines = text.replace(/\r/g, "").split("\n");
  let section = "Introduction";
  let buf = "";
  const chunks = [];

  const flush = () => {
    const t = buf.trim();
    if (t.length > 40) {
      chunks.push({ id: `${source}#${chunks.length + 1}`, source, section, text: t });
    }
    buf = "";
  };

  for (const line of lines) {
    if (detectHeadings && HEADING.test(line) && line.trim().length < 90) {
      flush();
      section = line.trim();
      continue;
    }
    if (buf.length + line.length > maxLen) flush();
    buf += line + "\n";
  }
  flush();
  return chunks;
}
