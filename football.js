const BASE = 'https://v3.football.api-sports.io';
export async function apiRequest(endpoint) {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) throw new Error('API_FOOTBALL_KEY تنظیم نشده است');
  const response = await fetch(`${BASE}${endpoint}`, { headers: { 'x-apisports-key': key }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Football API error: ${response.status}`);
  const json = await response.json();
  if (json.errors && Object.keys(json.errors).length) throw new Error(JSON.stringify(json.errors));
  return json.response ?? [];
}
export async function fetchFixtures(date = new Date().toISOString().slice(0,10)) {
  const rows = await apiRequest(`/fixtures?date=${encodeURIComponent(date)}`);
  return rows.map(x => ({ id:x.fixture.id, date:x.fixture.date, status:x.fixture.status?.short, league:x.league?.name, country:x.league?.country, home:x.teams?.home?.name, away:x.teams?.away?.name, homeLogo:x.teams?.home?.logo, awayLogo:x.teams?.away?.logo, homeGoals:x.goals?.home, awayGoals:x.goals?.away, venue:x.fixture.venue?.name }));
}
