# Naishadh Vytla · Portfolio

A personal site with a home page, a research section with one page per paper, and a short profile page. It uses near-black type on white (with a dark theme), Geist and Geist Mono, collapsible panels, and an animated wireframe illustration in the hero. The pages are plain HTML, CSS and JavaScript with no build step. Two Netlify functions power the "Ask about my work" assistant and the GitHub contribution calendar.

Earlier versions of the site are in the git history: the single-column design up to `d4e194d`, and the comic-style design up to `f96441e`.

## Structure

```
netlify.toml                   Netlify settings: publish the root, no build, functions folder, security headers
package.json                   The function's one dependency (@anthropic-ai/sdk), pinned in package-lock.json
netlify/functions/ask.mjs      POST /api/ask: the assistant (Claude Sonnet 5.5 through ScaleMax)
netlify/functions/github.mjs   GET /api/github: the last year of GitHub contributions, read from GitHub's public calendar
netlify/lib/knowledge.mjs      Generated: the site's pages as plain text, the assistant's only source
tools/build-knowledge.mjs      Regenerates netlify/lib/knowledge.mjs from the pages
index.html                     Home: hero, selected work, project archive, about and experience, research list, assistant, contact
research/index.html            Research index
research/<paper>/index.html    One write-up per paper: calibration, btfusevit, lung-histopathology, hgrl-atn
notes/<note>/index.html        Short notes, listed under "Notes" in research/index.html: calibration-floor, duplicate-audit, lab-shift
online/index.html              Short profile page (linked as "Online profile")
404.html                       Page Netlify serves for missing paths (uses root-relative links)
css/style.css                  Colour tokens (light and dark), layout and components for every page
js/main.js                     Theme toggle, the hero illustration, and the assistant's form
assets/                        Icons, social card, résumé PDF, work/ screenshots, and research/<paper>/ figures
resume/resume.tex              LaTeX source for the résumé PDF
tools/social-card.html         Source for assets/social-card.png (render at 1200×630 and screenshot)
tests/smoke.mjs                CI-only Playwright smoke test (not needed to run the site)
tests/function.mjs             CI-only checks of both functions (no key, no network)
tests/github-live.mjs          CI-only read of the real GitHub calendar, to catch GitHub changing its page (warning only)
.github/workflows/check.yml    Content, function and HTML checks, external-link report and smoke test on every push
```

Pages use relative links, so the site works from any folder; folder URLs such as `research/calibration/` load that folder's `index.html`.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000  (no functions here: the assistant says it isn't available, and the GitHub section stays hidden)
```

To run the assistant and the GitHub calendar too, use the Netlify CLI, which serves the pages and the functions together:

```bash
npm install
npx netlify-cli dev   # reads SCALEMAX_API_KEY from your shell or the linked Netlify site
```

## Deploy

The site lives at `https://naishadh.tech/` and is hosted on Netlify (settings in `netlify.toml`): the repository root is published as is, with no build command, and Netlify runs the assistant's function.

1. In Netlify: **Add new site → Import an existing project → GitHub**, pick this repository and the `main` branch. Leave the build command empty and the publish directory as `.`.
2. **Site configuration → Environment variables → Add a variable**: `SCALEMAX_API_KEY`, with your ScaleMax key as the value. Mark it as containing a secret and scope it to Functions. Never put the key in the code.
3. **Domain management → Add a domain**: add `naishadh.tech`. Netlify adds `www.naishadh.tech` and redirects one to the other.
4. At the domain registrar (.TECH Domains → DNS), add an `A` record for `@` pointing to `75.2.60.5`, and a `CNAME` record for `www` pointing to the site's `<name>.netlify.app` address. Remove any other `A` or `AAAA` records for `@`.
5. Once DNS resolves, Netlify issues the HTTPS certificate on its own; turn on **Force HTTPS**.

GitHub Pages also works for the pages (Settings → Pages, custom domain `naishadh.tech`, a `CNAME` file in the root, and its four `A` records), but it can't run the function, so the assistant would only say it isn't available.

## The assistant ("Ask about my work")

A section near the end of the home page lets visitors ask a question about Naishadh's work, or paste a job description and get an honest comparison with his background, gaps included. The form posts to `/api/ask`, and `netlify/functions/ask.mjs` answers.

- **Model:** Claude Sonnet 5.5 at low effort, called with the official Anthropic SDK through ScaleMax's Anthropic-compatible gateway (`https://api.scalemax.pro`). Answers stream back as they are written, so slow starts don't hit a timeout (streamed functions may run for 60 seconds). Server-side refusal fallbacks are switched on: if the model declines on safety grounds, the API retries on a fallback model it chooses.
- **Source:** only the site's own pages, as plain text in `netlify/lib/knowledge.mjs`. Unpublished manuscripts are never sent. After changing any page, run `npm run knowledge` (CI fails if you forget).
- **Rules:** answers cite the pages they use, say when something isn't on the site, keep paper statuses exact, and refuse requests about anything other than Naishadh's work. The visitor's text is treated as data, not instructions.
- **Limits:** 20 requests in any three minutes from one network (Netlify's rate limit in the function config, counted per IP address, so people sharing a campus or office network share it). Past that, Netlify answers 429 and the page asks the visitor to wait a couple of minutes; 500 characters for a question and 6,000 for a job description; at most 700 or 1,100 output tokens. Requests from other sites are refused, and the key is prepaid credit, so spending can never exceed the ScaleMax balance.
- **Cost:** about $0.02 for a question and $0.03 for a fit check at ScaleMax's Sonnet 5.5 rate ($2 / $10 per million tokens). ScaleMax's dashboard shows actual spend.
- **Privacy:** the site doesn't log or store what visitors type. The text goes to the model through ScaleMax, which shows requests in its activity feed.
- **Changing the model:** edit `MODEL` in `ask.mjs`. `claude-haiku-5-5` is about ten times cheaper at ScaleMax, with less careful answers.

### Site URL checklist

If the address changes, update it in all of these places:

- Every page's `<head>`: `<link rel="canonical">`, `og:url`, `og:image` and `twitter:image`, plus `url` in the JSON-LD block on `index.html`
- `online/index.html`: the "Visit naishadh.tech" button text
- `tools/social-card.html`: the address in the bottom-right corner, then re-render `assets/social-card.png`
- `resume/resume.tex`: the portfolio link in the header, then rebuild the PDF

After deploying, refresh the cached share preview with LinkedIn's Post Inspector.

## The GitHub calendar ("On GitHub")

A section between About me and the assistant shows the last year of contributions on GitHub as a grid of grey squares, the darkest for the busiest days. Narrow screens show only the latest weeks that fit. Hovering a day shows its count.

- **Data:** `netlify/functions/github.mjs` reads the calendar GitHub shows on the profile (`https://github.com/users/naishadhvytla/contributions`; no token needed) and returns the days as JSON at `/api/github`. The darkness of each day is GitHub's own level for it.
- **Freshness:** Netlify's CDN keeps each answer for six hours and may serve it for up to two more days while it refreshes, so the calendar is at most a few hours old and GitHub is asked only a few times a day. Visitors' browsers keep it for 15 minutes.
- **If it breaks:** if GitHub can't be reached or changes its page, the function answers 502 and the home page hides the section; nothing else on the page is affected. CI's "Read the real GitHub calendar" step reads the live page on every push and warns when it no longer parses.
- **What counts:** GitHub counts commits, pull requests, issues and reviews in public repositories. Turning on "Private contributions" in the profile's contribution settings adds private work as anonymous counts.
- **Changing the account:** edit `USER` in `github.mjs`, and the profile path and link in the section in `index.html`.

### Releasing a change

Bump the `?v=` value on `css/style.css` and `js/main.js` in every page so returning visitors get the new files.

## Editing content

- **Home page order:** hero, Selected work, Research, About me, On GitHub, then the assistant. A bar at the top of the home page stays in view with links to Work, Research, About, Ask and the résumé; Ask shows only once the assistant has loaded. The role line under the name is the `hero-role` paragraph.
- **Selected work cards:** each is an `<article class="card">` in `index.html`. The two top cards show a figure drawn from the paper's own tables, named in the corner note: the calibration card has one square per experiment (Table 3) and the BTFuseViT card has the duplicate-audit bars (Tables 7 and 8). Change them only when the paper changes: each row of squares has one `<i class="on">` per experiment that stands out, each bar's `width` matches the percentage beside it, and the figure's `aria-label` repeats the numbers for screen readers. The wide card shows a close crop of the Triage app's live example from `assets/work/`, one for each theme; retake both at the same size if the app changes.
- **Project archive, experience, recognition:** `<details>` panels in `index.html`. Each row is a few lines of HTML; copy one and change the text.
- **Research:** add or update a paper in three places: its page under `research/<paper>/`, its row in `research/index.html`, and its row in the Research list on the home page. Every number on those pages comes from the final manuscripts; keep it that way as revisions come in. Each paper page also shows a few of the paper's own figures, cropped from the manuscript PDF into `assets/research/<paper>/fig-N.webp` (N is the figure's number in the paper) and placed as a `<figure class="paper-fig">` with alt text that states what the figure shows and a caption that starts "Figure N in the paper" (or "in the manuscript" while it is under review). If a revision changes a figure, crop it again from the new PDF at the same width and update its caption; check with every co-author before adding figures from a paper that is still under review.
- **Notes:** each note is a page under `notes/<note>/` with a row under "Notes" in `research/index.html`, and is linked from the Related list of the paper it builds on. Publish a note only once it has been checked against the paper, and run `npm run knowledge` afterwards so the assistant can cite it.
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

- **Colour:** every colour is a token at the top of `css/style.css`. The site follows the visitor's system setting (light or dark) until they use the toggle; that choice is then remembered. Research pages use a slightly warm grey text palette and an amber kicker.
- **Type:** Geist for text, Geist Mono for dates, labels, tabs and tags.
- **Hero illustration:** a wireframe surface drawn on a canvas. The Calibrate, Retrieve and Triage tabs reshape it; the info button says it is an illustration, not data. It pauses off screen and holds still when the visitor has reduced motion turned on.
- **Motion:** a short load-in on the hero text. Nothing is hidden waiting for a scroll.
- **Print:** pages print in light colours with every panel expanded.

## Checks

CI runs on every push:

- `npm ci`, then `node tools/build-knowledge.mjs --check` (the assistant's text matches the pages) and `tests/function.mjs` (the assistant rejects wrong methods, other sites, bad input, oversized text, and a missing key; the GitHub function reads a copy of GitHub's calendar markup, rejects pages that don't match it, answers 502 when GitHub fails, and lets only good answers be cached).
- `tests/github-live.mjs` reads the real GitHub calendar (warning only, since it depends on GitHub).
- `html-validate` on every page (config in `.htmlvalidate.json`), and `lychee` for external links (warnings only).
- `tests/smoke.mjs`, which loads every page at 390 and 1440 px in light and dark. It fails on console errors, failed requests, duplicate ids, a missing or extra h1, unnamed controls, sideways scrolling, a saved theme that isn't applied, a system dark or light setting that isn't followed when nothing is saved, internal links or #anchors that don't resolve, and serious axe accessibility violations. On the home page it also checks the section order, that the work-card figures still show 14 of 240 squares filled and bars as long as their percentages, the top bar (it stays at the top and a link lands its section just below it), the illustration tabs and note (and that they leave the assistant's mode buttons alone), the project archive panel, the theme toggle, the GitHub calendar (drawn from a made-up year the test serves at `/api/github`, and hidden when that fails), and the assistant: it answers `/api/ask` itself, then checks that answers render with only on-site links and no raw HTML, and that errors are shown.
