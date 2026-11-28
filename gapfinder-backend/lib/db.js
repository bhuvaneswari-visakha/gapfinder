import fs from "fs";
fs.mkdirSync("data", { recursive: true });
export const readJSON = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
export const writeJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
