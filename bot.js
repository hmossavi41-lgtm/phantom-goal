import { Bot, InlineKeyboard } from "grammy";
import { db } from "./db.js";
import { providerStatus, getFixtures } from "./football.js";

const token = process.env.BOT_TOKEN;
if (!token) {
  console.warn("[bot] BOT_TOKEN not set; Telegram bot is disabled.");
}
export const bot = token ? new Bot(token) : null;

const upsertUser = ctx => {
  const u = ctx.from;
  db.prepare(`INSERT INTO users(telegram_id,username,first_name) VALUES(?,?,?)
    ON CONFLICT(telegram_id) DO UPDATE SET username=excluded.username, first_name=excluded.first_name`)
    .run(String(u.id), u.username || "", u.first_name || "");
};

const menu = () => new InlineKeyboard()
  .text("🧠 مسابقه فوتبالی", "quiz").row()
  .text("🏆 برترین‌ها", "top").text("👤 پروفایل من", "profile").row()
  .text("⚽ مسابقات", "fixtures").text("ℹ️ راهنما", "help");

if (bot) {
  bot.command("start", async ctx => {
    upsertUser(ctx);
    await ctx.reply("⚽ به فانتوم گل خوش آمدی!\nمرجع سرگرمی و اطلاعات فوتبال.", { reply_markup: menu() });
  });
  bot.command("help", ctx => ctx.reply("از منوی زیر برای مسابقه، پروفایل، رتبه‌بندی و مسابقات استفاده کن.", { reply_markup: menu() }));
  bot.callbackQuery("help", async ctx => { await ctx.answerCallbackQuery(); await ctx.reply("فانتوم گل: مسابقه اطلاعات فوتبالی، امتیاز، پروفایل و اطلاعات مسابقات."); });
  bot.callbackQuery("profile", async ctx => {
    upsertUser(ctx);
    const u = db.prepare("SELECT * FROM users WHERE telegram_id=?").get(String(ctx.from.id));
    await ctx.answerCallbackQuery();
    await ctx.reply(`👤 ${u.first_name || "کاربر"}\n⭐ امتیاز: ${u.points}\n✅ پاسخ درست: ${u.correct_answers}\n🎮 مسابقه‌ها: ${u.games_played}`);
  });
  bot.callbackQuery("top", async ctx => {
    const rows = db.prepare("SELECT first_name,username,points FROM users ORDER BY points DESC,correct_answers DESC LIMIT 10").all();
    await ctx.answerCallbackQuery();
    await ctx.reply(rows.length ? "🏆 برترین کاربران\n\n" + rows.map((u,i)=>`${i+1}. ${u.first_name || u.username || "کاربر"} — ${u.points} امتیاز`).join("\n") : "هنوز امتیازی ثبت نشده است.");
  });
  bot.callbackQuery("quiz", async ctx => {
    upsertUser(ctx);
    const q = db.prepare("SELECT * FROM questions WHERE active=1 ORDER BY RANDOM() LIMIT 1").get();
    await ctx.answerCallbackQuery();
    if (!q) return ctx.reply("فعلاً سؤالی موجود نیست.");
    db.prepare("UPDATE users SET games_played=games_played+1 WHERE telegram_id=?").run(String(ctx.from.id));
    const kb = new InlineKeyboard()
      .text(`الف) ${q.a}`, `answer:${q.id}:a`).row()
      .text(`ب) ${q.b}`, `answer:${q.id}:b`).row()
      .text(`ج) ${q.c}`, `answer:${q.id}:c`).row()
      .text(`د) ${q.d}`, `answer:${q.id}:d`);
    await ctx.reply(`🧠 ${q.question}\n\nبرای پاسخ یکی از گزینه‌ها را انتخاب کن.`, { reply_markup: kb });
  });
  bot.callbackQuery(/^answer:(\d+):([abcd])$/, async ctx => {
    const [, id, choice] = ctx.match;
    const q = db.prepare("SELECT * FROM questions WHERE id=? AND active=1").get(Number(id));
    await ctx.answerCallbackQuery();
    if (!q) return ctx.reply("این سؤال دیگر در دسترس نیست.");
    if (choice === q.answer) {
      db.prepare("UPDATE users SET points=points+10, correct_answers=correct_answers+1 WHERE telegram_id=?").run(String(ctx.from.id));
      await ctx.reply(`🎉 آفرین! پاسخ درست بود؛ ۱۰ امتیاز گرفتی.\n${q.explanation}`);
    } else {
      await ctx.reply(`این پاسخ درست نبود.\nپاسخ صحیح: ${q[q.answer]}\n${q.explanation}`);
    }
  });
  bot.callbackQuery("fixtures", async ctx => {
    await ctx.answerCallbackQuery();
    try {
      const today = new Date().toISOString().slice(0,10);
      const data = await getFixtures({ date: today });
      if (!data.live) return ctx.reply("اطلاعات زنده هنوز فعال نشده است. مدیر باید کلید API فوتبال را در تنظیمات سرور وارد کند.");
      if (!data.fixtures.length) return ctx.reply("برای امروز مسابقه‌ای در داده‌های دریافتی پیدا نشد.");
      await ctx.reply("⚽ مسابقات امروز\n\n" + data.fixtures.slice(0,20).map(f=>`${f.home} ${f.homeScore ?? "-"} - ${f.awayScore ?? "-"} ${f.away}\n${f.league} | ${f.status}`).join("\n\n"));
    } catch { await ctx.reply("در دریافت اطلاعات مسابقات خطایی رخ داد. کمی بعد دوباره تلاش کن."); }
  });
  bot.catch(err => console.error("[bot] update error:", err.error));
}
