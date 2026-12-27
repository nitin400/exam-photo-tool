# Exam Photo Tool

**A free website that prepares photos and signatures for Indian exam forms, in the right
size and KB. Your pictures never leave your device.**

### [Open the website](https://exam-photo-tool.examsphotosresize.workers.dev)

[![The home page: exam photo and signature, in the right size](public/share.png)](https://exam-photo-tool.examsphotosresize.workers.dev)

> This is not a government website. Always compare the sizes with the official notice of
> your exam. The exam website decides if it accepts a file.

## What it does

1. **Pick your exam:** SSC, UPSC, IBPS, SBI, RBI, SEBI, NABARD or MPSC.
2. **Add a picture.** The tool finds the face, or cleans the paper behind a signature.
3. **Download the file**, with the right pixels, KB and format, and a list of what was checked.

It also has:

- **Custom size:** type your own KB, ratio, pixels or centimetres for any other form
- Signature, UPSC's three signatures, left thumb impression and handwritten declaration
- A guide for the live photo of SSC, which takes no photo upload
- A new plain white background, if your wall is not plain. It comes with a clear warning
- English, Hindi and Marathi, and a day and night mode

## Privacy

- There is **no server** that receives pictures, no login, no cookies and no tracking. All work
  happens in the browser, also in airplane mode.
- The browser itself blocks the website from sending data to other websites
  ([public/_headers](public/_headers)). Automatic tests try to break this rule.
- Location and other hidden data inside a photo are removed.

## Where the rules come from

Every size has an official source and a date: [docs/SPEC-SOURCES.md](docs/SPEC-SOURCES.md).

**Did you find a wrong size, or did a form refuse a file?** Please
[open an issue](https://github.com/nitin400/exam-photo-tool/issues) with the exam and a link to the
official notice. Issues are public, so **never add a real photo, signature or registration
number**.

## Run it on your computer

You need Node.js 22.23.4 or newer (this project uses 24), and Chrome for the browser tests.

```
npm install
npm run dev
```

Then open http://localhost:4321.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site at http://localhost:4321. If it says a server is already running, just open that address |
| `npm run build` | Creates the finished website in `dist/` |
| `npm run phone` | Builds the site and opens it to phones on the same Wi-Fi. Stop it with Ctrl + C |
| `npm run check` | Looks for mistakes in the code |
| `npm test` | Runs the automatic tests. Run `npm run build` first |
| `npm run test:browser` | Tests the engine and the finished site in Chrome |
| `npm run cloudflare` | Shows the finished site at http://localhost:4324 with the real security rules |
| `npm run deploy` | Runs the checks, then publishes the site on Cloudflare |
| `npm run alerts` | Looks for changed exam rules and new notices. Takes about half a minute |
| `npm run share-image` | Makes the picture for shared links again. Run `npm run dev` first |
| `npm run sources` | Updates `docs/SPEC-SOURCES.md` after an exam rule changes |

## How it is built

Plain files made with [Astro](https://astro.build), [Preact](https://preactjs.com) and TypeScript,
hosted for free on Cloudflare. JPG files are written by MozJPEG. Two small MediaPipe models by
Google find the face and the person.

| Folder | What is inside |
|---|---|
| `src/data/exams/` | One file per exam, with its rules and sources |
| `src/engine/` | The image work: resize, reach the KB, clean the paper, check the result |
| `src/components/` | The tool on the page |
| `src/i18n/` | All texts in English, Hindi and Marathi |
| `tests/` | Tests for the rules, the engine and the website |
| `docs/` | More to read, see below |

| Document | What it is |
|---|---|
| [PLAN.md](docs/PLAN.md) | The plan, the folder structure and what the tool cannot do |
| [DECISIONS.md](docs/DECISIONS.md) | Every decision and its reason |
| [SPEC-SOURCES.md](docs/SPEC-SOURCES.md) | Every exam rule and its official source |
| [PORTAL-TEST.md](docs/PORTAL-TEST.md) | How to test the files on a real exam form |
| [PHONE-TEST.md](docs/PHONE-TEST.md) | How to test on a real phone |
| [LAUNCH.md](docs/LAUNCH.md) | How to publish the website |
| [RULE-ALERTS.md](docs/RULE-ALERTS.md) | What to do when an exam changes its rules |

## Licence

There is no open source licence yet, so all rights are reserved: you may read the code, but
please ask before you reuse it. The two models are by Google, under the
[Apache License 2.0](src/engine/models/LICENSE). The other libraries and their licences are on the
[credits page](https://exam-photo-tool.examsphotosresize.workers.dev/credits/).
