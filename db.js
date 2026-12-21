import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dbPath = process.env.DB_PATH || "./data/phantom-goal.sqlite";
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
export const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  telegram_id TEXT PRIMARY KEY,
  username TEXT,
  first_name TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL, d TEXT NOT NULL,
  answer TEXT NOT NULL CHECK(answer IN ('a','b','c','d')),
  explanation TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS leagues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  country TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'local'
);
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  league TEXT NOT NULL DEFAULT '',
  provider_id TEXT,
  UNIQUE(name, league)
);
CREATE TABLE IF NOT EXISTS fixtures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  league TEXT NOT NULL DEFAULT '',
  kickoff TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  home_score INTEGER,
  away_score INTEGER,
  provider_id TEXT UNIQUE,
  source TEXT NOT NULL DEFAULT 'local',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`);

const count = db.prepare("SELECT COUNT(*) AS n FROM questions").get().n;
if (!count) {
  const seed = [
    ["کدام کشور قهرمان جام جهانی ۲۰۲۲ شد؟","فرانسه","آرژانتین","کرواسی","مراکش","b","آرژانتین در فینال قهرمان شد."],
    ["باشگاه بارسلونا در کدام کشور قرار دارد؟","ایتالیا","پرتغال","اسپانیا","آلمان","c","بارسلونا یک باشگاه اسپانیایی است."],
    ["لقب تیم ملی برزیل چیست؟","سه‌شیرها","سامبا","خروس‌ها","آتزوری","b","تیم ملی برزیل با نام سامبا شناخته می‌شود."],
    ["توپ طلا معمولاً به چه کسی اهدا می‌شود؟","بهترین بازیکن سال","بهترین داور","بهترین مربی","بهترین دروازه‌بان هر بازی","a","توپ طلا جایزه فردی بازیکن فوتبال است."]
  ];
  const insert = db.prepare("INSERT INTO questions(question,a,b,c,d,answer,explanation) VALUES(?,?,?,?,?,?,?)");
  const tx = db.transaction(rows => rows.forEach(r => insert.run(...r)));
  tx(seed);
}
for (const name of ["Premier League","La Liga","Bundesliga","Serie A","Ligue 1","UEFA Champions League"]) {
  db.prepare("INSERT OR IGNORE INTO leagues(name,country) VALUES(?,?)").run(name, name === "UEFA Champions League" ? "Europe" : "");
}
