import "dotenv/config";
import express from "express";
import helmet from "helmet";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";
import { bot } from "./bot.js";
import { providerStatus, footballGet, getFixtures } from "./football.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-me";
const SESSION_SECRET = process.env.SESSION_SECRET || "unsafe-development-secret";
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(root, "public")));

const sessions = new Map();
function makeToken() { return crypto.randomBytes(32).toString("hex"); }
function signed(token) { return `${token}.${crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex")}`; }
function validCookie(value="") {
  const [token, sig] = value.split(".");
  if (!token || !sig) return false;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) && sessions.has(token);
}
function auth(req,res,next) {
  const cookie = (req.headers.cookie || "").split(";").map(x=>x.trim()).find(x=>x.startsWith("pg_session="))?.slice(11);
  if (!validCookie(cookie)) return res.status(401).json({ error: "ابتدا وارد پنل مدیریت شوید." });
  next();
}
app.get("/api/status", (req,res)=>res.json({ ok:true, provider:providerStatus(), botUsername:process.env.BOT_USERNAME || "", users:db.prepare("SELECT COUNT(*) n FROM users").get().n, questions:db.prepare("SELECT COUNT(*) n FROM questions WHERE active=1").get().n }));
app.post("/api/login", (req,res)=>{
  const password = String(req.body.password || "");
  const a = Buffer.from(password), b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length || !crypto.timingSafeEqual(a,b)) return res.status(401).json({error:"رمز عبور اشتباه است."});
  const token=makeToken(); sessions.set(token,true);
  res.setHeader("Set-Cookie", `pg_session=${signed(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`);
  res.json({ok:true});
});
app.post("/api/logout", auth, (req,res)=>{
  const cookie=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("pg_session="))?.slice(11);
  sessions.delete(cookie?.split(".")[0]); res.setHeader("Set-Cookie","pg_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"); res.json({ok:true});
});
app.get("/api/admin/summary", auth, (req,res)=>{
  res.json({
    users:db.prepare("SELECT COUNT(*) n FROM users").get().n,
    points:db.prepare("SELECT COALESCE(SUM(points),0) n FROM users").get().n,
    questions:db.prepare("SELECT COUNT(*) n FROM questions").get().n,
    leagues:db.prepare("SELECT COUNT(*) n FROM leagues").get().n,
    fixtures:db.prepare("SELECT COUNT(*) n FROM fixtures").get().n,
    provider:providerStatus()
  });
});
app.get("/api/admin/questions", auth, (req,res)=>res.json(db.prepare("SELECT * FROM questions ORDER BY id DESC").all()));
app.post("/api/admin/questions", auth, (req,res)=>{
  const {question,a,b,c,d,answer,explanation=""}=req.body;
  if (![question,a,b,c,d].every(x=>typeof x==="string" && x.trim()) || !["a","b","c","d"].includes(answer)) return res.status(400).json({error:"همه گزینه‌ها و پاسخ صحیح را کامل وارد کنید."});
  const info=db.prepare("INSERT INTO questions(question,a,b,c,d,answer,explanation) VALUES(?,?,?,?,?,?,?)").run(question.trim(),a.trim(),b.trim(),c.trim(),d.trim(),answer, String(explanation).slice(0,500));
  res.json({ok:true,id:info.lastInsertRowid});
});
app.delete("/api/admin/questions/:id", auth, (req,res)=>{ db.prepare("UPDATE questions SET active=0 WHERE id=?").run(Number(req.params.id)); res.json({ok:true}); });
app.get("/api/admin/users", auth, (req,res)=>res.json(db.prepare("SELECT telegram_id,username,first_name,points,correct_answers,games_played,created_at FROM users ORDER BY points DESC LIMIT 200").all()));
app.get("/api/admin/fixtures", auth, (req,res)=>res.json(db.prepare("SELECT * FROM fixtures ORDER BY kickoff DESC LIMIT 100").all()));
app.post("/api/admin/fixtures/sync", auth, async (req,res)=>{
  try {
    const date=String(req.body.date || new Date().toISOString().slice(0,10));
    const data=await getFixtures({date});
    if (!data.live) return res.status(400).json({error:"کلید API فوتبال تنظیم نشده است."});
    const save=db.prepare(`INSERT INTO fixtures(home_team,away_team,league,kickoff,status,home_score,away_score,provider_id,source,updated_at)
      VALUES(@home,@away,@league,@kickoff,@status,@homeScore,@awayScore,@id,'API-Football',CURRENT_TIMESTAMP)
      ON CONFLICT(provider_id) DO UPDATE SET status=excluded.status,home_score=excluded.home_score,away_score=excluded.away_score,updated_at=CURRENT_TIMESTAMP`);
    const tx=db.transaction(rows=>rows.forEach(f=>save.run({...f, kickoff:f.date, homeScore:f.homeScore, awayScore:f.awayScore})));
    tx(data.fixtures);
    res.json({ok:true,count:data.fixtures.length});
  } catch { res.status(502).json({error:"دریافت اطلاعات از سرویس فوتبال ناموفق بود."}); }
});
app.get("/admin", (req,res)=>res.sendFile(path.join(root,"public","admin.html")));
app.get("/", (req,res)=>res.sendFile(path.join(root,"public","index.html")));

const server=app.listen(PORT,()=>console.log(`[web] Phantom Goal listening on ${PORT}`));
if (bot) bot.start({ onStart: info=>console.log(`[bot] logged in as @${info.username}`) }).catch(e=>console.error("[bot] startup failed",e));
process.on("SIGINT",()=>{ bot?.stop(); server.close(()=>process.exit(0)); });
process.on("SIGTERM",()=>{ bot?.stop(); server.close(()=>process.exit(0)); });
