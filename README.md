# Naishadh Vytla · Portfolio

A one-page professional portfolio: a single reading column, hairline rules, monospace metadata and one accent colour, in light and dark. Plain HTML, CSS and JavaScript with no build step and no runtime dependencies beyond Google Fonts (Geist and Geist Mono).

The earlier comic-style version of this site is in the git history (up to commit `f96441e`).

## Structure

```
index.html                 All content and markup
css/style.css              Colour tokens (light and dark), layout, components
js/main.js                 Theme toggle, section index, copy email, pose tile
404.html                   Page GitHub Pages serves for missing paths
assets/                    Icons, social-card.png and Naishadh_Vytla_Resume.pdf
resume/resume.tex          LaTeX source for the résumé PDF
tools/social-card.html     Source for assets/social-card.png (render at 1200×630 and screenshot)
tests/smoke.mjs            CI-only Playwright smoke test (not needed to run the site)
.github/workflows/check.yml  HTML validation, link check and smoke test on every push
```

| Section | id | What it holds |
| --- | --- | --- |
| About | `#about` | Name, current role, a three-paragraph summary that links to the work, and three headline figures |
| Work & Experience | `#experience` | Calibo AI Academy and the Smart Swift Innovations internship |
| Research | `#research` | Four manuscripts with status, venue, authors, "My part" lines and results |
| Selected Projects | `#projects` | Triage, Clarity, RAG Document QA, AI Resume Screener, generative-model experiments |
| Technical Stack | `#stack` | Six skill groups |
| Education | `#education` | Degree, CGPA, coursework |
| Recognition | `#recognition` | Hackathon, scholarship and certifications |
| Contact | `#contact` | Email with a copy button |

Papers and projects have their own anchors (`#paper-btfusevit`, `#project-clarity` and so on), so you can link straight to one.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy on GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → pick the branch and `/ (root)`. There is no build step. `.nojekyll` keeps Pages from processing the files.

### Site URL checklist

The site lives at `https://naishadh.tech/`. If the address changes, update it in all of these places:

- `index.html`: `<link rel="canonical">`, `og:url`, `og:image`, `twitter:image`, and `url` in the JSON-LD block
- `404.html`: the favicon link and the "back to the portfolio" link
- `tools/social-card.html`: the address in the bottom-right corner, then re-render `assets/social-card.png`
- `resume/resume.tex`: the portfolio link in the header, then rebuild the PDF

After deploying, refresh the cached share preview with LinkedIn's Post Inspector.

### Releasing a change

Bump the `?v=` date on `css/style.css` and `js/main.js` in `index.html` so returning visitors get the new files.

## Editing content

Everything is in `index.html`. Each role, paper and project is one `<article class="entry">`; copy one and change the text.

- **Paper status:** each paper has a status badge (`status--warn` for preparing, `status--ok` for under review) and a venue. Update them as decisions come in, and update "Statuses are as of" in the Research intro at the same time.
- **Calibo AI Academy:** the entry has one line on the training and links to Triage. Add a `<ul class="points">` as the programme goes on.
- **Phone number:** left off the site and the public résumé on purpose, since both are public.
- **Figures:** the two diagrams under the calibration study are schematics drawn as inline SVG. They are labelled as schematics and are not results.

## Résumé

`assets/Naishadh_Vytla_Resume.pdf` is linked as `resume.pdf` under the summary. It is built from `resume/resume.tex`, which you can also open in Overleaf.

```bash
cd resume
pdflatex resume.tex && pdflatex resume.tex
cp resume.pdf ../assets/Naishadh_Vytla_Resume.pdf
```

- **Phone number:** the public PDF has none. For a copy to send with applications, build with `pdflatex "\def\phone{+91 00000 00000}\input{resume}"` and keep that file out of the repository.
- **Logo:** none by default. To add one, save the image next to `resume.tex` and set `\logofile` as described at the top of the file.
- **Keep it in step:** when a paper's status or a role changes, update both `index.html` and `resume.tex`, then rebuild.

## Design notes

- **Colour:** every colour is a token at the top of `css/style.css`. The page follows the visitor's OS theme; the toggle in the footer overrides it and the choice is remembered.
- **Type:** Geist for text, Geist Mono for dates, labels and tags.
- **Section index:** on screens 1180px and wider, a list of sections sits to the left of the column and marks the one being read.
- **Pose tile:** the small figure beside the name is a skeleton graph, the input the calibration study works with, moving between a few poses. It is decorative, hidden from screen readers, pauses off screen, and holds still when the visitor has reduced motion turned on.
- **Motion:** one short load-in on the summary. Nothing is hidden waiting for a scroll.
- **Print:** the page prints in light colours without the toggle, index or tile.

## Checks

CI runs on every push: `html-validate` (config in `.htmlvalidate.json`), `lychee` for internal links and anchors (external links are reported as warnings), and `tests/smoke.mjs`. The smoke test loads the page at 390 and 1440 px in light and dark. It fails on console errors, failed requests, duplicate ids, unnamed controls, broken anchors, sideways scrolling, serious axe accessibility violations, a theme toggle that doesn't switch or persist, a copy button that gives no feedback, and a section index that marks the wrong section.
