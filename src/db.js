import fs from 'node:fs/promises';
import path from 'node:path';

const dir = path.resolve('data');
const file = path.join(dir, 'db.json');
const initial = {
  users: {}, questions: [
    { id: 1, question: 'هر تیم فوتبال در شروع مسابقه چند بازیکن در زمین دارد؟', options: ['۹', '۱۰', '۱۱', '۱۲'], answer: 2, active: true },
    { id: 2, question: 'مدت زمان معمول هر نیمه مسابقه چند دقیقه است؟', options: ['۳۰', '۴۰', '۴۵', '۵۰'], answer: 2, active: true }
  ],
  fixtures: [],
  settings: { nextQuestionId: 3 }
};
let state = initial;
let writeQueue = Promise.resolve();

export async function initDb() {
  await fs.mkdir(dir, { recursive: true });
  try { state = JSON.parse(await fs.readFile(file, 'utf8')); }
  catch { state = structuredClone(initial); await persist(); }
  state.users ??= {}; state.questions ??= []; state.fixtures ??= []; state.settings ??= { nextQuestionId: 1 };
}
function persist() {
  const snapshot = JSON.stringify(state, null, 2);
  writeQueue = writeQueue.then(async () => {
    const tmp = `${file}.tmp`;
    await fs.writeFile(tmp, snapshot, 'utf8');
    await fs.rename(tmp, file);
  });
  return writeQueue;
}
export function getStats() {
  return { users: Object.keys(state.users).length, questions: state.questions.length, fixtures: state.fixtures.length };
}
export function getUser(id) { return state.users[String(id)] ?? null; }
export async function touchUser(from) {
  const id = String(from.id); const old = state.users[id] ?? {};
  state.users[id] = { ...old, id, firstName: from.first_name ?? old.firstName ?? '', username: from.username ?? old.username ?? '', points: old.points ?? 0, correct: old.correct ?? 0, played: old.played ?? 0, joinedAt: old.joinedAt ?? new Date().toISOString(), lastSeen: new Date().toISOString() };
  await persist(); return state.users[id];
}
export async function recordAnswer(id, correct) {
  const u = state.users[String(id)]; if (!u) return;
  u.played++; if (correct) { u.correct++; u.points += 10; }
  await persist(); return u;
}
export function getTopUsers(limit = 10) { return Object.values(state.users).sort((a,b) => b.points-a.points).slice(0, limit); }
export function getRandomQuestion() { const list = state.questions.filter(q => q.active !== false); return list.length ? list[Math.floor(Math.random()*list.length)] : null; }
export function getQuestions() { return state.questions; }
export async function addQuestion(data) {
  const q = { id: Number(state.settings.nextQuestionId ?? 1), question: String(data.question).slice(0,500), options: data.options.map(x=>String(x).slice(0,150)), answer: Number(data.answer), active: true };
  if (!q.question || q.options.length < 2 || q.answer < 0 || q.answer >= q.options.length) throw new Error('Invalid question');
  state.settings.nextQuestionId = q.id + 1; state.questions.push(q); await persist(); return q;
}
export async function saveFixtures(fixtures) {
  const map = new Map(state.fixtures.map(x => [String(x.id), x]));
  for (const f of fixtures) map.set(String(f.id), f);
  state.fixtures = [...map.values()].slice(-1000); await persist(); return state.fixtures.length;
}
export function getFixtures(limit=30) { return state.fixtures.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(0,limit); }
