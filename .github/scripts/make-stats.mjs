// Renders the stats card in light + dark variants.
//
//   GITHUB_TOKEN=$(gh auth token) node .github/scripts/make-stats.mjs
//
// Self-hosted on purpose. The usual hosted card services are a third-party
// dependency that takes the profile down with them — github-readme-stats was
// returning 503 when this was written. This talks to the GitHub API directly and
// commits a plain SVG, so the profile has no runtime dependency on anyone.
//
// Only aggregate numbers are emitted. No repository, org or account names ever
// reach the card, which is what lets the workflow's privacy guard pass.

import { writeFileSync, mkdirSync } from "node:fs";

const USER = process.env.PROFILE_USER ?? "Abaans";
const TOKEN = process.env.GITHUB_TOKEN;
if (!TOKEN) {
  console.error("GITHUB_TOKEN is required. Try: GITHUB_TOKEN=$(gh auth token) node .github/scripts/make-stats.mjs");
  process.exit(1);
}

const QUERY = `query($login:String!){
  user(login:$login){
    followers{totalCount}
    repositories(first:100, ownerAffiliations:OWNER, isFork:false){
      totalCount
      nodes{
        stargazerCount
        languages(first:10, orderBy:{field:SIZE,direction:DESC}){
          edges{ size node{ name color } }
        }
      }
    }
    contributionsCollection{ contributionCalendar{ totalContributions } }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query: QUERY, variables: { login: USER } }),
});
const json = await res.json();
if (json.errors) {
  console.error(JSON.stringify(json.errors, null, 2));
  process.exit(1);
}

const u = json.data.user;
const repos = u.repositories.nodes;

const stats = [
  ["Contributions", u.contributionsCollection.contributionCalendar.totalContributions],
  ["Repositories", u.repositories.totalCount],
  ["Stars earned", repos.reduce((n, r) => n + r.stargazerCount, 0)],
  ["Followers", u.followers.totalCount],
];

// Aggregate language bytes across every owned, non-fork repo.
const bytes = new Map();
for (const r of repos) {
  for (const e of r.languages.edges) {
    const prev = bytes.get(e.node.name) ?? { size: 0, color: e.node.color };
    bytes.set(e.node.name, { size: prev.size + e.size, color: prev.color ?? e.node.color });
  }
}
const total = [...bytes.values()].reduce((n, v) => n + v.size, 0) || 1;
const TOP = 5;  // more than this and the legend overruns the card width
const ranked = [...bytes.entries()].sort((a, b) => b[1].size - a[1].size);
const langs = ranked.slice(0, TOP).map(([name, v]) => ({
  name,
  color: v.color ?? "#8b949e",
  pct: (v.size / total) * 100,
}));
const restPct = ranked.slice(TOP).reduce((n, [, v]) => n + v.size, 0) / total * 100;
if (restPct > 0.05) langs.push({ name: "Other", color: "#8b949e", pct: restPct });

const THEMES = {
  light: { file: "stats.svg", bg: "#ffffff", text: "#1f2328", muted: "#59636e", rule: "#d1d9e0", track: "#eff2f5" },
  dark: { file: "stats-dark.svg", bg: "#0d1117", text: "#e6edf3", muted: "#7d8590", rule: "#21262d", track: "#161b22" },
};

const W = 1000;
const H = 232;
const PAD = 60;

function statBlock(theme) {
  const colW = 150;
  return stats
    .map(([label, value], i) => {
      const x = PAD + i * colW;
      return `<text x="${x}" y="96" fill="${theme.text}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="34" font-weight="700">${value}</text>
    <text x="${x}" y="118" fill="${theme.muted}" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="10" letter-spacing="1.6">${label.toUpperCase()}</text>`;
    })
    .join("\n    ");
}

function langBar(theme) {
  const x0 = PAD;
  const barW = W - PAD * 2;
  let x = x0;
  const segs = langs.map((l) => {
    const w = (l.pct / 100) * barW;
    const seg = `<rect x="${x.toFixed(2)}" y="172" width="${Math.max(w, 0).toFixed(2)}" height="8" fill="${l.color}"/>`;
    x += w;
    return seg;
  });
  // Legend, laid out left to right with a measured-ish advance per entry.
  let lx = x0;
  const legend = langs.map((l) => {
    const label = `${l.name} ${l.pct.toFixed(1)}%`;
    const item = `<circle cx="${lx + 4}" cy="${204 - 4}" r="4" fill="${l.color}"/>
    <text x="${lx + 14}" y="204" fill="${theme.muted}" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="10.5">${label}</text>`;
    lx += 14 + label.length * 6.6 + 24;
    return item;
  });
  return `<rect x="${x0}" y="172" width="${barW}" height="8" rx="4" fill="${theme.track}"/>
    <g clip-path="url(#barclip)">${segs.join("")}</g>
    ${legend.join("\n    ")}`;
}

function svg(theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub statistics for ${USER}">
  <defs>
    <clipPath id="barclip"><rect x="${PAD}" y="172" width="${W - PAD * 2}" height="8" rx="4"/></clipPath>
  </defs>

  <rect width="${W}" height="${H}" fill="${theme.bg}"/>

  <text x="${PAD}" y="44" fill="${theme.muted}" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="10.5" letter-spacing="2.4">AT A GLANCE</text>
  <rect x="${PAD}" y="56" width="${W - PAD * 2}" height="1" fill="${theme.rule}"/>

  ${statBlock(theme)}

  <text x="${PAD}" y="160" fill="${theme.muted}" font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace" font-size="10.5" letter-spacing="2.4">LANGUAGES BY BYTES</text>
  ${langBar(theme)}
</svg>
`;
}

mkdirSync(".github/images", { recursive: true });
for (const theme of Object.values(THEMES)) {
  writeFileSync(`.github/images/${theme.file}`, svg(theme));
  console.log(`wrote .github/images/${theme.file}`);
}
console.log(stats.map(([k, v]) => `${k}=${v}`).join("  "));
console.log("langs:", langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(", "));
