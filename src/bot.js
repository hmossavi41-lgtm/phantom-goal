import { Bot, InlineKeyboard } from 'grammy';
import { touchUser, getRandomQuestion, recordAnswer, getTopUsers, getFixtures } from './db.js';

export function startBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || process.env.TELEGRAM_TOKEN || process.env.TOKEN;
  if (!token) { console.log('[bot] token missing; bot disabled'); return null; }
  const bot = new Bot(token);
  bot.command('start', async ctx => {
    await touchUser(ctx.from);
    await ctx.reply('👻 به فانتوم گل خوش آمدی!\n\nآمار فوتبال، مسابقات و چالش اطلاعات فوتبالی در دسترس توست.', { reply_markup: new InlineKeyboard().text('🧠 آزمون فوتبال', 'quiz').text('🏆 برترین‌ها', 'top').row().text('⚽ بازی‌ها', 'fixtures') });
  });
  bot.command('help', ctx => ctx.reply('دستورات:\n/start شروع\n/quiz آزمون\n/top برترین‌ها\n/fixtures بازی‌ها'));
  bot.command('quiz', async ctx => { await touchUser(ctx.from); await sendQuiz(ctx); });
  bot.command('top', async ctx => { const rows=getTopUsers(); await ctx.reply(rows.length ? '🏆 برترین کاربران:\n'+rows.map((u,i)=>`${i+1}. ${u.firstName || u.username || u.id} — ${u.points} امتیاز`).join('\n') : 'هنوز کاربری امتیاز نگرفته است.'); });
  bot.command('fixtures', async ctx => { const rows=getFixtures(15); await ctx.reply(rows.length ? rows.map(f=>`${f.home} ${f.homeGoals ?? '-'} : ${f.awayGoals ?? '-'} ${f.away}\n${f.league ?? ''} | ${f.date}`).join('\n\n') : 'هنوز مسابقه‌ای ذخیره نشده است. برای دریافت بازی‌ها، همگام‌سازی پنل مدیریت را اجرا کنید.'); });
  bot.callbackQuery('quiz', async ctx => { await ctx.answerCallbackQuery(); await touchUser(ctx.from); await sendQuiz(ctx); });
  bot.callbackQuery('top', async ctx => { await ctx.answerCallbackQuery(); const rows=getTopUsers(); await ctx.reply(rows.length ? rows.map((u,i)=>`${i+1}. ${u.firstName || u.username || u.id} — ${u.points}`).join('\n') : 'هنوز امتیازی ثبت نشده.'); });
  bot.callbackQuery('fixtures', async ctx => { await ctx.answerCallbackQuery(); const rows=getFixtures(15); await ctx.reply(rows.length ? rows.map(f=>`${f.home} ${f.homeGoals ?? '-'} : ${f.awayGoals ?? '-'} ${f.away}\n${f.league ?? ''} | ${f.date}`).join('\n\n') : 'فعلاً مسابقه‌ای ذخیره نشده است.'); });
  bot.callbackQuery(/^answer:(\d+):(\d+)$/, async ctx => {
    const [,qid,choice]=ctx.match; const q=globalThis.quizQuestions?.get(Number(qid));
    if (!q) return ctx.answerCallbackQuery({text:'این آزمون منقضی شده است.'});
    globalThis.quizQuestions.delete(Number(qid)); const ok=Number(choice)===q.answer; await recordAnswer(ctx.from.id,ok);
    await ctx.answerCallbackQuery({text:ok?'درست گفتی! +۱۰ امتیاز':'پاسخ درست نبود'});
    await ctx.reply(ok?'✅ آفرین! ۱۰ امتیاز گرفتی.':`❌ پاسخ درست: ${q.options[q.answer]}`);
  });
  bot.catch(err => console.error('[bot] update error', err));
  globalThis.quizQuestions = new Map();
  bot.start({ onStart: info => console.log(`[bot] logged in as @${info.username}`) }).catch(e=>console.error('[bot] polling failed',e));
  return bot;
}
async function sendQuiz(ctx) {
  const q=getRandomQuestion(); if (!q) return ctx.reply('فعلاً سوال فعالی وجود ندارد.');
  const id=Date.now()+Math.floor(Math.random()*1000); globalThis.quizQuestions.set(id,q);
  const kb=new InlineKeyboard(); q.options.forEach((v,i)=>kb.text(v,`answer:${id}:${i}`).row());
  await ctx.reply(`🧠 ${q.question}`,{reply_markup:kb});
  setTimeout(()=>globalThis.quizQuestions?.delete(id), 10*60*1000).unref?.();
}
