import crypto from "crypto";
import jwt from "jsonwebtoken";
import { readJSON, writeJSON } from "./db.js";

const FILE = "data/users.json";
const SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString("hex");
const users = () => readJSON(FILE, []);

export function createUser(email, password, name = "Student") {
  const all = users();
  if (all.find((u) => u.email === email)) throw new Error("Email already registered");
  const salt = crypto.randomBytes(8).toString("hex");
  const u = { id: "u" + Date.now(), email, name, salt, hash: hash(password, salt) };
  all.push(u);
  writeJSON(FILE, all);
  return u;
}

// Demo credentials for judges: demo@gapfinder.ai / demo123
export function seedDemo() {
  if (!users().find((u) => u.email === "demo@gapfinder.ai")) createUser("demo@gapfinder.ai", "demo123", "Demo Student");
}

export function login(email, password) {
  const u = users().find((x) => x.email === email);
  if (!u || u.hash !== hash(password, u.salt)) throw new Error("Invalid email or password");
  const token = jwt.sign({ id: u.id, name: u.name }, SECRET, { expiresIn: "7d" });
  return { token, user: { id: u.id, name: u.name, email: u.email } };
}

export function requireAuth(req, res, next) {
  const t = (req.headers.authorization || "").replace("Bearer ", "");
  try { req.user = jwt.verify(t, SECRET); next(); }
  catch { res.status(401).json({ error: "Login required" }); }
}
