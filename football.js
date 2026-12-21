const BASE = (process.env.API_FOOTBALL_BASE || "https://v3.football.api-sports.io").replace(/\/$/, "");
const KEY = process.env.API_FOOTBALL_KEY;

export function providerStatus() {
  return { configured: Boolean(KEY), provider: KEY ? "API-Football" : "Local sample data", live: Boolean(KEY) };
}

export async function footballGet(endpoint, params = {}) {
  if (!KEY) return { available: false, reason: "API key is not configured", response: [] };
  const url = new URL(`${BASE}/${endpoint.replace(/^\//, "")}`);
  for (const [k,v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const response = await fetch(url, { headers: { "x-apisports-key": KEY }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`Football provider returned HTTP ${response.status}`);
  const data = await response.json();
  if (data.errors && Object.keys(data.errors).length) throw new Error("Football provider reported an API error");
  return { available: true, response: data.response || [], results: data.results ?? 0 };
}

export async function getFixtures({ date, league, season } = {}) {
  if (!KEY) return { live: false, fixtures: [] };
  const data = await footballGet("fixtures", { date, league, season });
  return { live: true, fixtures: data.response.map(x => ({
    id: x.fixture?.id,
    date: x.fixture?.date,
    status: x.fixture?.status?.short,
    league: x.league?.name,
    home: x.teams?.home?.name,
    away: x.teams?.away?.name,
    homeScore: x.goals?.home,
    awayScore: x.goals?.away
  })) };
}
