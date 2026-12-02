# A. B. Electrical & Maintenance — Website

[![CI](https://github.com/adrianeyre/ab-electrical/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/adrianeyre/ab-electrical/actions/workflows/ci.yml?query=branch%3Amain)
[![Coverage](https://codecov.io/gh/adrianeyre/ab-electrical/graph/badge.svg?branch=main)](https://codecov.io/gh/adrianeyre/ab-electrical)
[![Release](https://github.com/adrianeyre/ab-electrical/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/adrianeyre/ab-electrical/actions/workflows/release.yml)
[![Pages](https://github.com/adrianeyre/ab-electrical/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/adrianeyre/ab-electrical/actions/workflows/pages.yml)
[![Latest release](https://img.shields.io/github/v/release/adrianeyre/ab-electrical?sort=semver)](https://github.com/adrianeyre/ab-electrical/releases/latest)
[![Node](https://img.shields.io/badge/node-%3E%3D26-339933?logo=node.js&logoColor=white)](package.json)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D12-F69220?logo=pnpm&logoColor=white)](package.json)
[![Conventional Commits](https://img.shields.io/badge/Conventional%20Commits-1.0.0-FE5196?logo=conventionalcommits&logoColor=white)](https://www.conventionalcommits.org)
[![semantic-release](https://img.shields.io/badge/semantic--release-conventionalcommits-e10079?logo=semantic-release)](https://github.com/semantic-release/semantic-release)

A professional, single-page marketing website for **A. B. Electrical & Maintenance**, a reliable, local,  NAPIT-registered and TrustMark-approved electrician serving Nottinghamshire, Derbyshire and
the wider East Midlands for over 25 years.

## Features

- **Single page**, fully responsive (mobile-first), tested down to 375px.
- **Light / Dark / System themes** — the toggle cycles through all three; "System" follows the OS preference 
live. The choice is saved to `localStorage` and applied before first paint (no flash).
- **Standout animations** — animated glows and an orbiting logo emblem in the hero, count-up stats,
  scroll-reveal sections, hover micro-interactions, a sticky header with scroll shadow, and a
  back-to-top button. All motion respects `prefers-reduced-motion`, and can also be switched off
  from the in-page **Accessibility** panel.
- **Accessible — built to WCAG 2.2 Level AA** (see [Accessibility](#accessibility) below).
- **No build step / no runtime dependencies** — plain HTML, CSS and vanilla JS. Fonts from Google
  Fonts. The dev dependencies are only for linting, tests and releases.
- The contact form composes a pre-filled email to `abelectrical29@hotmail.com` (no backend required).

## Structure

```
index.html            # markup + content + SEO/meta, inline anti-flash theme script
favicon.ico           # multi-size (16/32/48) tab icon
robots.txt            # crawler rules + sitemap pointer
sitemap.xml           # single-page sitemap
site.webmanifest      # PWA manifest (name, colours, icons)
assets/
  styles.css          # design tokens, theming, layout, animations
  script.js           # theme, nav, scroll reveal, counters, scrollspy, form, cookie consent,
                      #   motion preference, accessibility, privacy and terms dialogs
  favicon.svg         # scalable brand mark
  favicon-16/32/48.png
  apple-touch-icon.png    # 180×180 iOS home-screen icon
  icon-192/512.png        # PWA icons ("any")
  icon-maskable-512.png   # PWA maskable icon (safe-zone padded)
  images/             # image assets
scripts/              # build (dist/ for Pages) and a static server for previews and e2e
test/                 # Vitest unit tests: the page script in jsdom, the build, the release scripts
e2e/                  # Playwright end-to-end and axe-core accessibility tests
release/              # semantic-release plan + publish scripts, used by release.yml
.github/workflows/    # ci.yml, release.yml, pages.yml
```

## Privacy & cookies

The site uses only essential/functional local storage (theme, cookie acknowledgement, map opt-in
and motion preference) and shows a
dismissable notice with a full **Cookie Policy** modal. The Google Maps embed on the contact section
is **not loaded until the visitor clicks "Enable map"**, so no third-party map cookies are set without
consent. There are no analytics, tracking or advertising cookies.

The footer also links to a **Privacy policy** modal (what personal data is collected, the UK GDPR
lawful basis, retention, sharing and the visitor's rights, including complaining to the ICO) and a
**Terms and conditions** modal (website use, quotes, workmanship, payment, the 14-day cancellation
right and liability). Both reuse the shared dialog code in `script.js`, so they get the same focus
handling, Escape-to-close and no-`showModal()` fallback as the other modals.

## Accessibility

The site targets **WCAG 2.2 Level AA**. A footer **Accessibility** link (under *Cookie policy*)
opens a statement covering conformance, known limitations and how to report a problem.

Key points:

- **Contrast** — every text/background pair meets 4.5:1, and UI boundaries, focus rings and
  meaningful icons meet 3:1, in *both* themes. Colour tokens were chosen against the actual
  surfaces they sit on rather than by eye.
- **Focus** — a visible 3px ring on every control, never suppressed; dark panels swap to a white
  ring so it stays visible. `scroll-padding-top` keeps focused targets clear of the sticky header
  (2.4.11 Focus Not Obscured).
- **Target size** — all controls resolve to at least 24×24px (2.5.8), except links inline in a
  sentence, which the success criterion exempts.
- **Motion** — `prefers-reduced-motion` is honoured, and a **Reduce motion** toggle in the
  Accessibility panel disables all decorative animation and persists to `localStorage`
  (`ab-motion`), giving 2.2.2 a mechanism independent of OS settings.
- **Forms** — each error message is bound to its field with `aria-describedby`, an `role="alert"`
  summary announces how many fields need attention, and errors are never signalled by colour alone.
- **Structure** — one `<h1>`, no skipped heading levels, landmark regions, a skip link, and
  scrollable regions that are reachable by keyboard.

### Checking it

`pnpm e2e` runs [axe-core](https://github.com/dequelabs/axe-core) in Chromium against the page and
every dialog, in the light and dark themes, at desktop and phone widths, for the WCAG 2.0, 2.1
and 2.2 A/AA rules. Because it runs in a real browser, contrast is measured against the real
layout. CI runs it on every pull request.

## Run locally

It's a static site — just open `index.html`, or serve it. To work on it you need Node **26** or
later and pnpm **12** or later.

```bash
pnpm install
pnpm build      # copies the site's files into dist/
pnpm serve      # serves dist/ at http://localhost:4173
```

| Command          | What it does                                                      |
| ---------------- | ----------------------------------------------------------------- |
| `pnpm lint`      | ESLint, Prettier, Stylelint and html-validate                     |
| `pnpm typecheck` | TypeScript 7 over the tooling and tests                           |
| `pnpm test`      | Vitest unit tests (add `--coverage` for an lcov report)           |
| `pnpm e2e`       | Builds the site, then Playwright end-to-end and accessibility tests |
| `pnpm format`    | Fixes formatting and anything the linters can fix                 |

## CI, releases and deploys

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`. Lint,
  typecheck, unit tests (with coverage, sent to Codecov) and four end-to-end jobs (desktop and
  phone, accessibility and behaviour) all run side by side. **CI passed** is the single check
  to require.
- **Release** (`.github/workflows/release.yml`) runs on every push to `main`: semantic-release
  reads the [Conventional Commits](https://www.conventionalcommits.org) since the last tag, and a
  `feat:` or `fix:` commit bumps the version, updates `CHANGELOG.md` and publishes a GitHub release.
- **Pages** (`.github/workflows/pages.yml`) builds `dist/` and deploys it to GitHub Pages at the
  custom domain in `CNAME` on every push to `main`. *Settings → Pages → Source* must be set to
  **GitHub Actions**.

## Design system

A "Trust & Authority" corporate palette built around the A. B. Electrical mark: a signature
**cyan** (`#17A2DC`) with **blue** (`#005D86`), **navy** (`#003A65`) and **steel** (`#659DBD`).
Poppins headings + Inter body. Brand colours, spacing and radii are defined as CSS custom
properties in `assets/styles.css` and themed per mode — change them in one place. Light and dark
variants are designed together so contrast and brand feel stay consistent across both.

## Contact

- **Phone:** 01623 431440 · 07816 920771
- **Email:** abelectrical29@hotmail.com
- **Area:** Sutton-in-Ashfield (NG17 2DY) and the surrounding East Midlands
