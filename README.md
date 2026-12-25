# Naishadh Vytla · Portfolio

A personal site with a home page, a research section with one page per paper, and a short profile page. It uses near-black type on white (with a dark theme), Geist and Geist Mono, collapsible panels, and an animated wireframe illustration in the hero. The pages are plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages. A small script run by the deploy workflow keeps the GitHub contribution calendar current.

Earlier versions of the site are in the git history: the single-column design up to `6338735`, the comic-style design up to `8bb4a58`, and the Netlify-hosted version with the "Ask about my work" assistant up to `b81e835`.

## Structure

```
index.html                     Home: hero, selected work, project archive, about and experience, research list, GitHub calendar, contact
research/index.html            Research index
research/<paper>/index.html    One write-up per paper: calibration, btfusevit, lung-histopathology, hgrl-atn
notes/<note>/index.html        Short notes, listed under "Notes" in research/index.html: calibration-floor, duplicate-audit, lab-shift
online/index.html              One-screen profile page laid out like the social card (linked as "Online profile"); its cut-out photo is assets/naishadh-vytla.webp
404.html                       Page GitHub Pages serves for missing paths (uses root-relative links)
css/style.css                  Colour tokens (light and dark), layout and components for every page
js/main.js                     Theme toggle, the hero illustration, the GitHub calendar and the copy-email button
assets/                        Icons, social card, résumé PDF, work/ screenshots, and research/<paper>/ figures
resume/resume.tex              LaTeX source for the résumé PDF
tools/github-calendar.mjs      Reads GitHub's public contribution calendar and writes it as data/github.json
tools/social-card.html         Source for assets/social-card.jpg (render at 1200×630 and screenshot); uses social-card-photo.jpg beside it
tests/calendar.mjs             Checks of the calendar reader against a copy of GitHub's markup (no network)
tests/github-live.mjs          Reads the real GitHub calendar, to catch GitHub changing its page (warning only in CI)
tests/smoke.mjs                CI-only Playwright smoke test (not needed to run the site)
.github/workflows/pages.yml    Deploys the site to GitHub Pages on every push to main and every six hours
.github/workflows/check.yml    Calendar, HTML, external-link and smoke checks on every push and pull request
```

Pages use relative links, so the site works from any folder; folder URLs such as `research/calibration/` load that folder's `index.html`.

## Run it locally

```bash
npm run calendar          # optional: writes data/github.json so the GitHub section shows (needs the network)
python3 -m http.server 8000
# open http://localhost:8000
```

Without `data/github.json` the GitHub section stays hidden; everything else works. The file is ignored by git, since the deploy workflow writes its own.

## Deploy

The site lives at `https://naishadh.tech/` on GitHub Pages. `.github/workflows/pages.yml` publishes it on every push to `main`, every six hours (to refresh the calendar), and whenever you run it from the Actions tab. It copies only the pages, `css/`, `js/` and `assets/` into the published site, and adds `data/github.json`.

One-time setup:

1. **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
2. **Settings → Pages → Custom domain:** enter `naishadh.tech` and save. (With an Actions deploy, this setting is what counts; a `CNAME` file isn't needed.)
3. At the domain registrar (.TECH Domains → DNS), for `@` remove the old `A` record (`75.2.60.5`) and add four `A` records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153` and `185.199.111.153`. Optionally add the matching `AAAA` records (`2606:50c0:8000::153` to `2606:50c0:8003::153`). Point the `www` `CNAME` at `naishadhvytla.github.io`; GitHub then redirects `www` to the bare domain.
4. Once GitHub shows the DNS check as passed, tick **Enforce HTTPS**. The certificate can take up to an hour.
5. Recommended: verify the domain under your GitHub account's **Settings → Pages**, so no one else can claim it for their own Pages site.

Notes:

- GitHub Pages can't set response headers, so the old `nosniff`, `Referrer-Policy` and `X-Frame-Options` headers are gone; browsers' defaults apply. Nothing on the site depends on them.
- GitHub pauses scheduled workflows in a repository with no activity for 60 days. If the calendar stops updating, push any change or run the workflow by hand to restart it.

### Site URL checklist

If the address changes, update it in all of these places:

- Every page's `<head>`: `<link rel="canonical">`, `og:url`, `og:image` and `twitter:image`, plus `url` in the JSON-LD block on `index.html`
- `online/index.html`: the "naishadh.tech" link text
- `tools/social-card.html`: the address in the bottom-left corner, then re-render `assets/social-card.jpg`
- `resume/resume.tex`: the portfolio link in the header, then rebuild the PDF

After deploying, refresh the cached share preview with LinkedIn's Post Inspector.

## The GitHub calendar ("On GitHub")

A section between About me and the contact footer shows the last year of contributions on GitHub as a grid of grey squares, the darkest for the busiest days. Narrow screens show only the latest weeks that fit. Hovering a day shows its count.

- **Data:** `tools/github-calendar.mjs` reads the calendar GitHub shows on the profile (`https://github.com/users/naishadhvytla/contributions`; no token needed) and writes the days to `data/github.json`, which the home page loads. The darkness of each day is GitHub's own level for it.
- **Freshness:** the deploy workflow runs the script on every deploy and every six hours, so the calendar is at most about six hours old.
- **If it breaks:** if GitHub can't be reached or changes its page, the deploy keeps the calendar it published last time; with none at all, the home page hides the section and nothing else is affected. CI's "Read the real GitHub calendar" step reads the live page on every push and warns when it no longer parses.
- **What counts:** GitHub counts commits, pull requests, issues and reviews in public repositories. Turning on "Private contributions" in the profile's contribution settings adds private work as anonymous counts.
- **Changing the account:** edit `USER` in `tools/github-calendar.mjs`, and the profile path and link in the section in `index.html`.

### Releasing a change

Bump the `?v=` value on `css/style.css` and `js/main.js` in every page so returning visitors get the new files.

## Editing content

- **Home page order:** hero, Selected work, Research, About me, On GitHub, then the contact footer. A bar at the top of the home page stays in view with links to Work, Research, About and the résumé. The role line under the name is the `hero-role` paragraph, and the availability line under it is `hero-status`; change or remove it when you're no longer looking.
- **Selected work cards:** each is an `<article class="card">` in `index.html`. The two top cards show a figure drawn from the paper's own tables, named in the corner note: the calibration card has one square per experiment (Table 3) and the BTFuseViT card has the duplicate-audit bars (Tables 7 and 8). Change them only when the paper changes: each row of squares has one `<i class="on">` per experiment that stands out, each bar's `width` matches the percentage beside it, and the figure's `aria-label` repeats the numbers for screen readers. The wide card shows a close crop of the Triage app's live example from `assets/work/`, one for each theme, and two numbers from the app's own evaluation on 2,400 held-out applications; retake the crops and update the numbers if the app changes.
- **Project archive, experience, recognition:** `<details>` panels in `index.html`. Each row is a few lines of HTML; copy one and change the text.
- **Research:** add or update a paper in three places: its page under `research/<paper>/`, its row in `research/index.html`, and its row in the Research list on the home page. Every number on those pages comes from the final manuscripts; keep it that way as revisions come in. Each paper page also shows a few of the paper's own figures, cropped from the manuscript PDF into `assets/research/<paper>/fig-N.webp` (N is the figure's number in the paper) and placed as a `<figure class="paper-fig">` with alt text that states what the figure shows and a caption that starts "Figure N in the paper" (or "in the manuscript" while it is under review). If a revision changes a figure, crop it again from the new PDF at the same width and update its caption; check with every co-author before adding figures from a paper that is still under review.
- **Notes:** each note is a page under `notes/<note>/` with a row under "Notes" in `research/index.html`, and is linked from the Related list of the paper it builds on. Publish a note only once it has been checked against the paper.
- **Paper status:** set by each paper's `state` ("published", "accepted" or "under review"). It shows in the paper page's kicker, as the badge in `research/index.html`, and under the venue in the home page's Research list. Update all three, and the résumé, when a decision arrives. A published paper also links to its DOI from the top of its page, its Status section and its home page card; when IEEE assigns the calibration paper a volume and page numbers, add them to the citation in its Status section. The paper counts in the `research/` intro and descriptions and the hero sentence mention status too.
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

CI runs on every push and pull request:

- `tests/calendar.mjs`: the calendar reader handles a copy of GitHub's markup (including counts like "1,024"), rejects pages that don't match it, and reports GitHub being down.
- `tests/github-live.mjs` reads the real GitHub calendar (warning only, since it depends on GitHub).
- `html-validate` on every page (config in `.htmlvalidate.json`), and `lychee` for external links (warnings only).
- `tests/smoke.mjs`, which loads every page at 390 and 1440 px in light and dark. It fails on console errors, failed requests, duplicate ids, a missing or extra h1, unnamed controls, sideways scrolling, a saved theme that isn't applied, a system dark or light setting that isn't followed when nothing is saved, internal links or #anchors that don't resolve, and serious axe accessibility violations. On the research pages it checks that each of the paper's figures loads, fits the column, has alt text, and that its caption names the same figure number as its file. On the home page it also checks the section order, the availability line, the Triage numbers, that the work-card figures still show 14 of 240 squares filled and bars as long as their percentages, the top bar (it stays at the top and a link lands its section just below it), the illustration tabs and note, the project archive panel, the copy-email button, the theme toggle, and the GitHub calendar (drawn from a made-up year the test serves as `data/github.json`, and hidden when that file is missing).
