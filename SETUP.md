# Setup

This repo is a GitHub **profile repository**: because it is named `Abaans` and is
public, GitHub renders its `README.md` at the top of <https://github.com/Abaans>.

## Read this first: private contributions

The arcade grids are your real contribution calendar. Right now an anonymous
visitor sees only **~47** of your contributions, because **552** of them live in
private repos and are hidden. That is why the games look almost empty — it is not
a rendering bug, there is genuinely nothing there to draw.

Fix it in one place:

**<https://github.com/settings/profile>** → *Contributions* → tick
**Include private contributions on my profile**

This publishes anonymised counts only — no repository names, no commit messages.
Once it is on, regenerate the assets (below) and every grid fills in.

## How the visuals work

| Asset | Rendered by | Needs a secret? |
|---|---|---|
| `banner.svg`, `banner-dark.svg` | `.github/scripts/make-banner.mjs`, committed | no |
| `snake*.svg` | [Platane/snk](https://github.com/Platane/snk) | no |
| `pacman*`, `breakout*`, `galaga*`, `puzzle-bobble*`, `bomberman*`, `minesweeper*` | [abozanona/pacman-contribution-graph](https://github.com/abozanona/pacman-contribution-graph) | no |
| `stats.svg`, `stats-dark.svg` | `.github/scripts/make-stats.mjs`, committed | a token to read the API |

Every SVG lives in `.github/images/` and is referenced by a `<picture>` tag with a
`-dark` variant, so the profile follows the viewer's theme.

Nothing here is a hosted image. The obvious shortcut is github-readme-stats, but
it was returning **503** while this was being built — a hosted card is a live
dependency that takes your profile down with it. Every asset is a plain SVG in
this repo instead.

## Regenerating the arcade locally

This is the fastest path and needs no CI and no tokens:

```bash
cd ~/Documents/Abaans && for g in pacman breakout galaga puzzle-bobble bomberman minesweeper; do npx --yes pacman-contribution-graph@5.3.1 -g "$g" --pl github --un Abaans --gt github -o ".github/images/$g.svg"; npx --yes pacman-contribution-graph@5.3.1 -g "$g" --pl github --un Abaans --gt github-dark -o ".github/images/$g-dark.svg"; done
```

The snake comes from the `snk` action, which has a prebuilt bundle you can run
directly:

```bash
git clone --depth 1 --branch v3.5.0 https://github.com/Platane/snk.git /tmp/snk && cd /tmp/snk && INPUT_GITHUB_USER_NAME=Abaans INPUT_OUTPUTS=$'out/snake.svg?palette=github-light\nout/snake-dark.svg?palette=github-dark' node svg-only/dist/index.js && cp out/snake*.svg ~/Documents/Abaans/.github/images/
```

## Regenerating the stats card

```bash
cd ~/Documents/Abaans && GITHUB_TOKEN=$(gh auth token) node .github/scripts/make-stats.mjs
```

Deliberately **not** wired into the workflow. Run there, it would authenticate as
`GITHUB_TOKEN`, which sees only public data, and would quietly overwrite a
private-inclusive card with a thinner public-only one every night. Regenerate it
by hand when the numbers are worth refreshing.

The card emits aggregate counts only — no repository, org or account names — which
is what keeps it on the right side of the privacy guard.

## The nightly workflow

`.github/workflows/profile.yml` does the same two renders on a schedule (07:17 UTC)
and commits the results, so the grids stay current without you touching anything.

It needs no secrets. It does need the `workflow` scope on whatever token pushes it,
which the default `gh` login does not have:

```bash
gh auth refresh -h github.com -s workflow
```

```bash
cd ~/Documents/Abaans && git push && gh workflow run "Profile Assets"
```

This is optional. The committed SVGs render fine on their own; the workflow only
keeps them fresh.

## Editing the banner

Name, role line, handle, colours and grid density are constants at the top of
`.github/scripts/make-banner.mjs`. After editing:

```bash
node .github/scripts/make-banner.mjs
```

Output is deterministic — rerunning without changes produces byte-identical files,
so it never creates noise in the diff.

Two constraints, both learned the hard way here:

- GitHub renders these through `<img>`, which sandboxes the SVG. No JavaScript, no
  external fonts, no network requests — inline CSS and self-contained markup only.
- Some renderers freeze CSS animation at `t=0` and paint the `0%` keyframe forever.
  So every animated rule keeps a **visible** `0%` state and uses motion purely as
  an addition. Never fade an element in from `opacity: 0` — it will be permanently
  invisible in those renderers. The banner's accent bar disappeared exactly this way.

## Safety rails in the workflow

Before the publish job commits anything it:

- **Quarantines** renders containing an API error string, so a bad run cannot
  overwrite the last good copy of an asset.
- **Sanitizes** stray `@name` markup out of rendered cards.
- **Privacy-guards**: greps every asset for repository/account names against an
  allowlist and *fails the run* rather than committing a leak. Aggregate stats from
  private repos are fine; private repo and org names are not.
