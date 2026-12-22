import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDb, getStats, getTopUsers, getQuestions, addQuestion, getFixtures, saveFixtures } from './db.js';
import { fetchFixtures } from './football.js';
import { startBot } from './bot.js';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
await initDb();
const app=express(); app.disable('x-powered-by'); app.use(helmet({contentSecurityPolicy:false})); app.use(express.json({limit:'100kb'}));
const sessions=new Map();
function auth(req,res,next){ const token=req.headers.authorization?.replace(/^Bearer\s+/,'') || req.headers['x-session']; if(token && sessions.has(token)){req.admin=true;return next();} return res.status(401).json({error:'ورود لازم است'}); }
app.get('/health',(req,res)=>res.json({ok:true,service:'Phantom Goal',time:new Date().toISOString()}));
app.get('/api/public/stats',(req,res)=>res.json(getStats()));
app.get('/api/public/fixtures',(req,res)=>res.json(getFixtures(50)));
app.post('/api/admin/login',(req,res)=>{ const pass=String(req.body?.password??''); const expected=process.env.ADMIN_PASSWORD; if(!expected || pass.length!==expected.length || !crypto.timingSafeEqual(Buffer.from(pass),Buffer.from(expected))) return res.status(401).json({error:'رمز عبور نادرست است'}); const token=crypto.randomBytes(32).toString('hex'); sessions.set(token,true); res.json({token}); });
app.get('/api/admin/stats',auth,(req,res)=>res.json({...getStats(),top:getTopUsers(10)}));
app.get('/api/admin/questions',auth,(req,res)=>res.json(getQuestions()));
app.post('/api/admin/questions',auth,async(req,res)=>{try{const q=await addQuestion(req.body);res.status(201).json(q);}catch(e){res.status(400).json({error:e.message});}});
app.get('/api/admin/fixtures',auth,(req,res)=>res.json(getFixtures(100)));
app.post('/api/admin/sync-fixtures',auth,async(req,res)=>{try{const date=String(req.body?.date || new Date().toISOString().slice(0,10));const rows=await fetchFixtures(date);const count=await saveFixtures(rows);res.json({received:rows.length,totalStored:count,date});}catch(e){res.status(502).json({error:e.message});}});
app.use(express.static(path.resolve(__dirname,'../public')));
app.get('/admin',(req,res)=>res.sendFile(path.resolve(__dirname,'../public/admin.html')));
app.get('*',(req,res)=>res.sendFile(path.resolve(__dirname,'../public/index.html')));
const port=Number(process.env.PORT)||3000; app.listen(port,'0.0.0.0',()=>console.log(`[web] Phantom Goal running on ${port}`));
startBot();
