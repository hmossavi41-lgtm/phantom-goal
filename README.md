# PHANTOM GOAL ⚽👻

Telegram football bot + responsive web admin dashboard.

## Features
- Persian Telegram menu and football quiz
- User profiles, points and leaderboard
- SQLite persistence
- Web dashboard with password login
- Teams, leagues, fixtures and quiz question management
- Optional API-Football integration (API key is not included)
- Graceful fallback to local data if the football API is not configured

## Run locally
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Set `BOT_TOKEN`, `ADMIN_PASSWORD`, and `SESSION_SECRET`.
4. Run `npm install`, then `npm start`.
5. Open `http://localhost:3000/admin`.

## Deploy
Set the same environment variables in your hosting provider and use `npm start`.
The host must support persistent disk storage for SQLite. If its filesystem is ephemeral,
use a managed persistent database before relying on it for real users.

## Football data
The project does not pretend that demo data is live data. Without `API_FOOTBALL_KEY`,
the dashboard and bot show clearly labelled sample/local content. API-Football's free tier
has request and coverage limits. Check the provider's current plan and competition coverage
before promising a specific number of leagues, seasons, player stats or live events.

## Admin
Open `/admin` and sign in using `ADMIN_PASSWORD`. Change the default password before deployment.
