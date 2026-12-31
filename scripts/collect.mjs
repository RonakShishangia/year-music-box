// Collects one person's PUBLIC GitHub year into site/data/year.json.
// Usage: npm run collect -- <github-user> [year] [IANA time zone]
// Uses GITHUB_TOKEN, or the GitHub CLI's sign-in, only to raise the rate limit.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [user, year = '2026', timeZone = 'Asia/Kolkata'] = process.argv.slice(2);
if (!user) {
  console.error('Usage: npm run collect -- <github-user> [year] [time zone]');
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN ?? ghToken();
const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function ghToken() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

async function get(path) {
  const res = await fetch(`https://api.github.com/${path}`, {
    headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) },
  });
  if (res.status === 409) return []; // an empty repository has no commits
  if (!res.ok) throw new Error(`GitHub said ${res.status} for ${path}`);
  return res.json();
}

async function getAll(path) {
  const all = [];
  for (let page = 1; ; page++) {
    const body = await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    const items = body.items ?? body;
    all.push(...items);
    if (items.length < 100) return all;
  }
}

function localTime(iso) {
  const p = Object.fromEntries(parts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

const punches = [];
function punch(kind, iso, repo, title, url) {
  const { date, time } = localTime(iso);
  if (date.startsWith(year)) punches.push({ date, time, kind, repo, title, url });
}

// /users/:user/repos only ever lists public repositories, even with a token.
const repos = await getAll(`users/${user}/repos?type=owner&sort=created`);
for (const repo of repos) {
  if (repo.private) continue;
  if (repo.fork) {
    const { source } = await get(`repos/${repo.full_name}`);
    punch('fork', repo.created_at, repo.name, `Forked ${source.full_name}`, repo.html_url);
    continue;
  }
  // A day of slack on both sides; punch() keeps only the local year.
  const commits = await getAll(`repos/${repo.full_name}/commits?author=${user}&since=${year - 1}-12-31T00:00:00Z&until=${+year + 1}-01-02T00:00:00Z`);
  for (const c of commits) punch('commit', c.commit.author.date, repo.name, c.commit.message.split('\n')[0], c.html_url);
  for (const r of await getAll(`repos/${repo.full_name}/releases`)) {
    if (!r.draft) punch('release', r.published_at, repo.name, `Released ${r.name || r.tag_name}`, r.html_url);
  }
}

const prs = await getAll(`search/issues?q=${encodeURIComponent(`author:${user} type:pr is:public created:${year - 1}-12-31..${+year + 1}-01-01`)}`);
for (const pr of prs) punch('pr', pr.created_at, pr.repository_url.split('/').pop(), pr.title, pr.html_url);

punches.sort((a, b) => (a.date + a.time + a.kind + a.url < b.date + b.time + b.kind + b.url ? -1 : 1));
writeFileSync(
  new URL('../site/data/year.json', import.meta.url),
  `${JSON.stringify({ user, year: +year, timeZone, punches }, null, 1)}\n`,
);
console.log(`${punches.length} punches on ${new Set(punches.map((p) => p.date)).size} days`);
