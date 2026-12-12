# Naishadh Vytla · Portfolio

A personal site with a home page, a research section with one page per paper, and a short profile page. It uses near-black type on white (with a dark theme), Geist and Geist Mono, collapsible panels, and an animated wireframe illustration in the hero. Plain HTML, CSS and JavaScript: no build step and no runtime dependencies beyond Google Fonts.

Earlier versions of the site are in the git history: the single-column design up to `d4e194d`, and the comic-style design up to `f96441e`.

## Structure

```
netlify.toml                   Netlify settings: publish the root, no build, security headers
index.html                     Home: hero, selected work, project archive, about and experience, research list, contact
research/index.html            Research index
research/<paper>/index.html    One write-up per paper: calibration, btfusevit, lung-histopathology, hgrl-atn
online/index.html              Short profile page (linked as "Online profile")
404.html                       Page GitHub Pages serves for missing paths (uses root-relative links)
css/style.css                  Colour tokens (light and dark), layout and components for every page
js/main.js                     Theme toggle and the hero illustration
assets/                        Icons, social card, résumé PDF, and work/ screenshots
resume/resume.tex              LaTeX source for the résumé PDF
tools/social-card.html         Source for assets/social-card.png (render at 1200×630 and screenshot)
tests/smoke.mjs                CI-only Playwright smoke test (not needed to run the site)
.github/workflows/check.yml    HTML validation, external-link report and smoke test on every push
```

Pages use relative links, so the site works from any folder; folder URLs such as `research/calibration/` load that folder's `index.html`.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

The site lives at `https://naishadh.tech/` and is hosted on Netlify (settings in `netlify.toml`): the repository root is published as is, with no build step. Netlify also runs server functions, which the planned AI features need.

1. In Netlify: **Add new site → Import an existing project → GitHub**, pick this repository and its production branch. Leave the build command empty and the publish directory as `.`.
2. **Domain management → Add a domain**: add `naishadh.tech`. Netlify adds `www.naishadh.tech` and redirects one to the other.
3. At the domain registrar (.TECH Domains → DNS), add an `A` record for `@` pointing to `75.2.60.5`, and a `CNAME` record for `www` pointing to the site's `<name>.netlify.app` address. Remove any other `A` or `AAAA` records for `@`.
4. Once DNS resolves, Netlify issues the HTTPS certificate on its own; turn on **Force HTTPS**.

GitHub Pages also works for the static site (Settings → Pages, custom domain `naishadh.tech`, a `CNAME` file in the root, and its four `A` records), but it can't run the server functions the AI features need.

### Site URL checklist

If the address changes, update it in all of these places:

- Every page's `<head>`: `<link rel="canonical">`, `og:url`, `og:image` and `twitter:image`, plus `url` in the JSON-LD block on `index.html`
- `online/index.html`: the "Visit naishadh.tech" button text
- `tools/social-card.html`: the address in the bottom-right corner, then re-render `assets/social-card.png`
- `resume/resume.tex`: the portfolio link in the header, then rebuild the PDF

After deploying, refresh the cached share preview with LinkedIn's Post Inspector.

### Releasing a change

Bump the `?v=` value on `css/style.css` and `js/main.js` in every page so returning visitors get the new files.

## Editing content

- **Selected work cards:** each is an `<article class="card">` in `index.html`. The two top cards show illustrative UI windows (`.mock`), labelled "Illustrative preview"; the wide card shows screenshots from `assets/work/` (one for each theme).
- **Project archive, experience, recognition:** `<details>` panels in `index.html`. Each row is a few lines of HTML; copy one and change the text.
- **Research:** add or update a paper in three places: its page under `research/<paper>/`, its row in `research/index.html`, and its row in the Research list on the home page. Every figure on those pages comes from the final manuscripts; keep it that way as revisions come in.
- **Paper status:** set by each paper's `state` ("accepted" or "under review"). It shows in the paper page's kicker, as the badge in `research/index.html`, and under the venue in the home page's Research list. Update all three, and the résumé, when a decision arrives.
- **Phone number:** left off the site and the public résumé on purpose, since both are public.

## Résumé

`assets/Naishadh_Vytla_Resume.pdf` is the "Résumé" link in the hero and the header. It is built from `resume/resume.tex`, which you can also open in Overleaf.

```bash
cd resume
pdflatex resume.tex && pdflatex resume.tex
cp resume.pdf ../assets/Naishadh_Vytla_Resume.pdf
```

- **Phone number:** the public PDF has none. For a copy to send with applications, build with `pdflatex "\def\phone{+91 00000 00000}\input{resume}"` and keep that file out of the repository.
- **Logo:** none by default. To add one, save the image next to `resume.tex` and set `\logofile` as described at the top of the file.
- **Keep it in step:** when a paper's status or a role changes, update the site and `resume.tex`, then rebuild.

## Design notes

- **Colour:** every colour is a token at the top of `css/style.css`. The site starts in light; the toggle switches to dark and the choice is remembered. Research pages use a slightly warm grey text palette and an amber kicker.
- **Type:** Geist for text, Geist Mono for dates, labels, tabs and tags.
- **Hero illustration:** a wireframe surface drawn on a canvas. The Calibrate, Retrieve and Triage tabs reshape it; the info button says it is an illustration, not data. It pauses off screen and holds still when the visitor has reduced motion turned on.
- **Motion:** a short load-in on the hero text. Nothing is hidden waiting for a scroll.
- **Print:** pages print in light colours with every panel expanded.

## Checks

CI runs on every push: `html-validate` on every page (config in `.htmlvalidate.json`), `lychee` for external links (warnings only), and `tests/smoke.mjs`. The smoke test loads every page at 390 and 1440 px in light and dark. It fails on console errors, failed requests, duplicate ids, a missing or extra h1, unnamed controls, sideways scrolling, a saved theme that isn't applied, internal links or #anchors that don't resolve, and serious axe accessibility violations. On the home page it also checks the illustration tabs and note, the project archive panel, and that the theme toggle switches and persists.
