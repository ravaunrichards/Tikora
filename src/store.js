import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
const dbPath = path.join(dataDir, 'db.json');
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// Local persistence is retained only for development compatibility.
// Do not seed fake users, posts, messages, friendships, or metrics.
export function initialState() {
  return { users: [], posts: [], friendships: [], groups: [], messages: [], notifications: [], sessions: [], profileDetails: [], events: [], eventRsvps: [] };
}
export function loadStore() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbPath)) fs.writeFileSync(dbPath, JSON.stringify(initialState(), null, 2));
  try { return JSON.parse(fs.readFileSync(dbPath, 'utf8')); }
  catch { throw new Error(`Could not parse data store at ${dbPath}; back it up and restore valid JSON.`); }
}
export const db = loadStore();
export function saveStore() { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), { mode: 0o600 }); }
export { uid, now };
