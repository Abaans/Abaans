# Setup

This repo is a GitHub **profile repository**: because it is named `Abaans` and is
public, GitHub renders its `README.md` at the top of <https://github.com/Abaans>.

## How the visuals work

Nothing on the profile is a static screenshot. A scheduled Action
(`.github/workflows/profile.yml`) renders SVGs from the contribution calendar and
commits them into `.github/images/`. The README only points `<picture>` tags at
those files, with a `-dark` variant for each so the profile follows the viewer's
theme.

| Asset | Rendered by | Needs a secret? |
|---|---|---|
| `banner.svg`, `banner-dark.svg` | `.github/scripts/make-banner.mjs` (committed, run by hand) | no |
| `snake*.svg` | [Platane/snk](https://github.com/Platane/snk) | no |
| `pacman*`, `breakout*`, `galaga*`, `puzzle-bobble*`, `bomberman*`, `minesweeper*` | [abozanona/pacman-contribution-graph](https://github.com/abozanona/pacman-contribution-graph) | no |
| `metrics-overview.svg` | [lowlighter/metrics](https://github.com/lowlighter/metrics) | **yes** — `METRICS_TOKEN` |

The games work on the first run with no configuration at all. The metrics card is
the only piece that needs a token, and its step is `continue-on-error`, so until
you add one the run still succeeds and publishes everything else.

## First run

The workflow is scheduled for 07:17 UTC daily. To populate the images immediately
rather than waiting, trigger it by hand:

```bash
gh workflow run "Profile Assets" --repo Abaans/Abaans
```

Then watch it:

```bash
gh run watch --repo Abaans/Abaans
```

Until that first run finishes, the image slots in the README are expected to be
broken — the files genuinely do not exist yet.

## Enabling the metrics card

`lowlighter/metrics` needs a **classic** personal access token; the built-in
`GITHUB_TOKEN` cannot read the cross-repository data it aggregates.

1. Create one at <https://github.com/settings/tokens> (classic). Scope: `public_repo`
   is enough for public data only; add `repo` if you want private repositories
   folded into the language and line counts.
2. Add it as a repository secret named `METRICS_TOKEN` at
   `https://github.com/Abaans/Abaans/settings/secrets/actions`.

Generate the token and paste it into GitHub yourself — do not share it.

## Private contributions

The contribution calendar the games are drawn from only includes private activity
if you have opted in: **Profile → Contribution settings → Include private
contributions on my profile**. Without it the grids will look sparse relative to
your actual activity.

## Editing the banner

Name, role line, handle, colours and grid density are all constants at the top of
`.github/scripts/make-banner.mjs`. After editing:

```bash
node .github/scripts/make-banner.mjs
```

Output is deterministic — rerunning without changes produces byte-identical files,
so it never creates noise in the diff.

Two constraints worth keeping in mind, both learned the hard way:

- GitHub renders these through `<img>`, which sandboxes the SVG. No JavaScript, no
  external fonts, no network requests — only inline CSS and self-contained markup.
- Some renderers freeze CSS animation at `t=0` and paint the `0%` keyframe forever.
  So every animated rule keeps a **visible** `0%` state and uses motion purely as
  an addition. Never fade an element in from `opacity: 0`, or it will be invisible
  in those renderers.

## Safety rails in the workflow

The publish job does three things before it commits anything:

- **Quarantine** — a render containing an API error string is discarded so a bad
  run cannot overwrite the last good copy of an asset.
- **Sanitize** — strips stray `@name` markup out of rendered cards.
- **Privacy guard** — greps every asset for repository/account names against an
  allowlist and **fails the run** rather than committing a leak. Aggregate stats
  from private repos are fine; private repo and org names are not.

If you ever add plugins to the metrics step, keep `notable`, `repositories`,
`stars`, `projects`, `people`, `sponsors`, and `traffic` off — they render
`@org/repo` names into the card.
