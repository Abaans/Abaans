// Renders the profile banner in light + dark variants.
//
//   node .github/scripts/make-banner.mjs
//
// Everything is inline CSS/SMIL-free animation so it survives GitHub's
// <img> sandbox (no scripts, no external fonts, no network fetches).

import { writeFileSync, mkdirSync } from "node:fs";

const NAME = "STEVU";
const ROLE = "UI/UX  DESIGNER   ·   SYSTEM  DESIGNER";
const HANDLE = "github.com/Abaans";

const THEMES = {
  light: {
    file: "banner.svg",
    bg: "#ffffff",
    text: "#1f2328",
    muted: "#59636e",
    rule: "#d1d9e0",
    accent: "#0969da",
    cells: ["#eff2f5", "#aceebb", "#4ac26b", "#2da44e", "#116329"],
  },
  dark: {
    file: "banner-dark.svg",
    bg: "#0d1117",
    text: "#e6edf3",
    muted: "#7d8590",
    rule: "#21262d",
    accent: "#2f81f7",
    cells: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  },
};

const W = 1000;
const H = 200;

// Contribution-grid motif on the right: 7 rows tall, like the real calendar.
const COLS = 22;
const ROWS = 7;
const CELL = 9;
const GAP = 3;
const STEP = CELL + GAP;
const GRID_W = COLS * STEP - GAP;
const GRID_X = W - 60 - GRID_W;
const GRID_Y = (H - (ROWS * STEP - GAP)) / 2;

// Deterministic pseudo-random so reruns produce byte-identical files —
// otherwise every regeneration is a spurious diff.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function grid(theme) {
  const rand = rng(20260821);
  const out = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      const level = Math.floor(rand() ** 1.7 * theme.cells.length);
      const x = GRID_X + c * STEP;
      const y = GRID_Y + r * STEP;
      // Wave sweeps left-to-right; the row offset keeps it from looking like
      // a marching column.
      const delay = (c * 0.08 + r * 0.04).toFixed(2);
      out.push(
        `<rect class="c" x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="2" ` +
          `fill="${theme.cells[level]}" style="animation-delay:${delay}s"/>`
      );
    }
  }
  return out.join("\n    ");
}

function svg(theme) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${NAME} — ${ROLE.replace(/\s+/g, " ")}">
  <style>
    .c { opacity: .25; animation: pulse 6s ease-in-out infinite; }
    @keyframes pulse { 0%, 70%, 100% { opacity: .25 } 22% { opacity: 1 } }

    .sweep { animation: sweep 6s cubic-bezier(.4,0,.2,1) infinite; }
    @keyframes sweep { 0% { transform: translateX(-140px); opacity: 0 }
                       12% { opacity: 1 }
                       55% { transform: translateX(${W - 60}px); opacity: 1 }
                       70%, 100% { transform: translateX(${W - 60}px); opacity: 0 } }

    /* No entrance fade anywhere. Renderers that freeze CSS animation at t=0
       (Quick Look, GitHub's OG image pass, some feed readers) would paint the
       0% keyframe forever, so every animated rule here keeps its 0% state
       visible and motion is purely additive. */
    @media (prefers-reduced-motion: reduce) {
      .c, .sweep { animation: none }
      .c { opacity: .8 }
    }
  </style>

  <rect width="${W}" height="${H}" fill="${theme.bg}"/>

  <!-- accent rule, left gutter -->
  <rect x="60" y="62" width="3" height="76" rx="1.5" fill="${theme.accent}"/>

  <g>
    <text x="84" y="106" fill="${theme.text}"
          font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
          font-size="52" font-weight="700" letter-spacing="7">${NAME}</text>
    <text x="87" y="134" fill="${theme.muted}"
          font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace"
          font-size="12" letter-spacing="2.6">${ROLE}</text>
  </g>

  <g>
    ${grid(theme)}
  </g>

  <!-- baseline hairline + travelling highlight -->
  <rect x="60" y="171" width="${W - 120}" height="1" fill="${theme.rule}"/>
  <g class="sweep">
    <rect x="60" y="170.5" width="120" height="2" rx="1" fill="${theme.accent}" opacity=".85"/>
  </g>

  <text x="${W - 60}" y="186" text-anchor="end" fill="${theme.muted}"
        font-family="ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace"
        font-size="10.5" letter-spacing="1.4">${HANDLE}</text>
</svg>
`;
}

mkdirSync(".github/images", { recursive: true });
for (const theme of Object.values(THEMES)) {
  writeFileSync(`.github/images/${theme.file}`, svg(theme));
  console.log(`wrote .github/images/${theme.file}`);
}
