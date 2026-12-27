# Exam Photo & Signature Tool: Project Plan

Status: **approved on 26 December 2026. Phases 0 to 3 and 5 to 7 are done. The website is
public: https://exam-photo-tool.examsphotosresize.workers.dev
On 27 December 2026 the real NABARD form accepted our files ([PORTAL-TEST.md](PORTAL-TEST.md)),
and a first test on your Android phone worked. For Phase 4, a test on an iPhone is still open
([PHONE-TEST.md](PHONE-TEST.md)).
A native reader should also check the Hindi and Marathi texts.**
Last updated: 27 December 2026

## 1. What we are building

A free, simple website. A student picks an exam, adds a photo or signature, and
downloads a file that matches that exam's official rules. They never have to
type KB, pixels or ratios. For any other form, the page "Custom size" lets them
type exactly these numbers.

**Our promise:** correct numbers from the official notice, a clear "why this
will pass" check, and photos that never leave the phone.

### Main decisions

The full list, with reasons, is in [DECISIONS.md](DECISIONS.md).

| Topic | Decision |
|---|---|
| Exams in version 1 | SSC, UPSC, MPSC, NABARD, SEBI, IBPS, RBI, SBI |
| Money | No ads. Maybe a donation link later |
| Language | English, Hindi and Marathi |
| Way of working | Claude builds in small steps and explains simply; you test and approve |

## 2. What the official rules say

The complete, checked list is in [SPEC-SOURCES.md](SPEC-SOURCES.md), with a link
and date for every rule. In short:

| Exam | Photo | Signature | Thumb and declaration |
|---|---|---|---|
| **SSC** | **No photo upload**, live photo only | 10-20 KB, 6.0 x 2.0 cm at 300 DPI | Not asked |
| **UPSC** | 20-200 KB, plus live photo | 20-100 KB, **three signatures** in one image | Not asked |
| **MPSC** | Up to 50 KB, 3.5 x 4.5 cm | Up to 50 KB, 3.5 x 1.5 cm | Not asked |
| **SEBI, NABARD, IBPS, RBI, SBI** | 200 x 230 px, 20-50 KB, plus live photo | 140 x 60 px, 10-20 KB | Thumb 20-50 KB, declaration 50-100 KB |

### Still not certain

1. **SSC** gives 4.0 x 2.0 cm in one annexure of two notices. We use 6.0 x 2.0,
   which all three notices support.
2. **UPSC** documents give different limits. Our file fits all the ones we found.
3. **MPSC** documents are from 2021, and the upload page needs a login.
4. **SEBI** sizes are from 2025. Check again on 29 January 2027.
5. **NABARD** 2026 advertisement was seen only through search results.
6. **SBI** was checked for PO only, not for Junior Associate (Clerk).

## 3. What other websites get wrong

I read the pages of six competing tools. I did **not** test their output files.

| Problem | Example found |
|---|---|
| Outdated rules | Several still offer an "SSC CGL photo size", although SSC no longer takes a photo upload |
| Numbers above the limit | One lists 150 KB for the MPSC photo (official maximum is 50 KB) and 300 KB for UPSC (instruction sheet says 200 KB) |
| They disagree with each other | SSC signature is given as 6x2 cm, 4x2 cm, 3.5x1.5 cm and 140x60 px on different sites |
| No proof | Only one of the six cites a specific, dated official notice |
| Missing exams | I did not see NABARD or SEBI on the pages I read |
| Clutter | Flashcards, video tools, a Scribd downloader and unrelated promotions around the tool |

**Note:** they all already claim "processed in your browser". Privacy alone will
not make us different. **Correct rules and a visible check will.**

### The hidden reason signatures fail

SEBI and NABARD want a 140 x 60 px signature of **at least 10 KB**. I tested this:

| Signature size | Biggest possible JPG | Fits 10-20 KB? |
|---|---|---|
| 140 x 60 px | about 5-6 KB | **No, impossible with normal resizing** |
| 420 x 180 px (same shape) | about 20-37 KB | **Yes**, and it looks sharper |
| 140 x 60 px + harmless padding | 12 KB | **Yes**, with identical pixels |

The rule calls 140 x 60 "preferred", so both fixes look possible. We choose the
default after trying both on the real portal (Phase 3).

## 4. What makes ours different

1. **Pick the exam, not the numbers.** For other forms, type the numbers yourself.
2. **Pass/fail report before download:** format, KB, size, sharpness, background.
3. **Proof for every rule:** link to the official notice and "last checked" date.
4. **Honest guidance:** for SSC we say "you do not need a photo file" and show
   how to pass the live photo step.
5. **Special cases handled:** UPSC triple signature, thumb impression,
   handwritten declaration, MPSC's short file name.
6. **Never fake anything.** If the ink is blue and the rule says black, we ask the
   user to sign again. We do not recolour it.

## 5. How it works

```
Pick exam -> Pick document -> Add image -> Crop -> Check report -> Download
```

There is **no backend server**. The website is a set of plain files. All image
work runs on the student's own phone or computer. This is why it can be free,
fast and private at the same time.

### Tools

| Need | Tool | Why |
|---|---|---|
| Website | Astro 7 + TypeScript | Very light pages; one page per exam helps Google find us |
| Interactive part | Preact | Small and simple |
| Styling | Plain CSS with shared colour and spacing values | Nothing extra to download |
| Finding the face and the person | Two small MediaPipe models from Google (Apache-2.0), run by our own code | They work on the phone and add about 480 KB |
| Cropping | Cropper.js (MIT licence) | Works with touch |
| JPG compression | MozJPEG through `@jsquash/jpeg` (Apache-2.0) | Better quality per KB than the browser's own, same result on every phone |
| Heavy work | Web Worker | Page does not freeze |
| Movement | Plain CSS | Costs nothing and stays fast on old phones |
| Tests | Vitest + Playwright | Automatic checks of size and KB for every exam |
| Code storage | GitHub (free) | History and automatic publishing |
| Hosting | Cloudflare Workers static assets (free) | See section 7 |

### Algorithms

| Step | Method |
|---|---|
| Fix sideways phone photos | Read the photo's rotation tag |
| Crop | Finds the face and puts a frame in the exam's shape around it. The user can move it |
| Face check | One face, large enough, whole head inside, looking straight |
| New background (only if the user asks) | A model finds the person, then the edge is moved onto the real edge of the hair. The face stays as it is |
| Resize | Lanczos (keeps edges sharp) |
| Hit the KB range | Binary search on JPG quality, aiming near the **top** of the allowed range for best quality |
| File too small | Finer colour detail, then safe padding or more pixels in the same shape |
| File too big | Lower quality down to a safe limit. If it is still too big, the report says so |
| Clean signature paper | Remove uneven shadow, then separate ink from paper with a soft threshold, trim and centre |
| Check triple signature | Count separate rows of ink |
| Blur warning | Measures how steep the sharpest edges are at the final size |
| Correct cm size | Write the DPI value into the file |

## 6. Protecting photos and signatures

- **We never receive the images.** No upload, database, login or cookies. The browser
  saves only the choice of night mode, and only if the user presses that button.
- **The browser enforces it.** A Content Security Policy stops the page from
  sending data to any other website.
- **Users can check it themselves:** load the page, turn on airplane mode, and
  it should still work.
- **Hidden data is removed**, including GPS location inside phone photos.
- **No third-party scripts**: no ads, trackers or outside fonts.
- **Images are cleared from memory** when the user finishes or closes the page.
- Library versions are locked and checked for known security problems.
- A short, plain privacy page. India's data protection rules bring their main
  duties into force in May 2027; not collecting images keeps our exposure low.
  This is not legal advice.

## 7. Cost

| Item | Cost |
|---|---|
| Hosting on Cloudflare (static files are free and unlimited) | Rs 0 |
| GitHub, all libraries | Rs 0 |
| Address like `name.<account>.workers.dev` | Rs 0 |
| Optional `.in` domain | About Rs 600-1,500 a year plus GST |

**Total: Rs 0 to launch.** I suggest buying a domain only once it works, because
it helps users trust the site. Vercel's free plan is limited to non-commercial
use and 100 GB of traffic a month. Cloudflare does not charge for or cap static
file requests, so it is the safer choice when many students arrive at once.

## 8. Folder structure

```
exam-photo-tool/
├── docs/
│   ├── PLAN.md                 this file
│   ├── DECISIONS.md            every decision and why
│   ├── PORTAL-TEST.md          how to test our files on the real form
│   ├── PHONE-TEST.md           how to test the site on a real phone
│   ├── LAUNCH.md               how to publish the site
│   ├── RULE-ALERTS.md          what to do when an exam rule may have changed
│   └── SPEC-SOURCES.md         every rule and its source (made automatically)
├── public/
│   ├── _headers                security rules
│   ├── favicon.svg
│   └── share.png               the picture next to a shared link
├── src/
│   ├── data/
│   │   ├── exams/              one file per exam: ssc.json, upsc.json ...
│   │   ├── index.ts            gives the rules to the pages
│   │   └── schema.ts           stops us saving an incomplete exam rule
│   ├── engine/                 image work, no design code
│   │   ├── index.ts            the only file the website uses
│   │   ├── make-file.ts        picture in, finished file and report out
│   │   ├── decode.ts           opens the picture
│   │   ├── pixels.ts
│   │   ├── resize.ts
│   │   ├── fit-to-size.ts      hits the KB range
│   │   ├── jpeg.ts             writes and reads JPG files
│   │   ├── clean-paper.ts      signature, thumb and declaration
│   │   ├── face.ts             finds the face and the best frame
│   │   ├── background.ts       new background
│   │   ├── models/             the two models, their licence and the code that runs them
│   │   ├── checks.ts           the pass/fail report
│   │   └── worker.ts           runs the work in the background
│   ├── components/             the tool (choose, crop, result), the custom size, the exam
│   │                           pictures and the SSC photo guide
│   ├── i18n/                   all texts: en.json, hi.json, mr.json
│   ├── layouts/                the frame of every page, and day and night mode
│   ├── pages/
│   │   ├── [...language]/      every page in English, Hindi (/hi/) and Marathi (/mr/)
│   │   │   ├── index.astro         exam picker
│   │   │   ├── exams/[exam].astro  one page per exam
│   │   │   ├── custom.astro        your own KB and ratio
│   │   │   ├── privacy.astro
│   │   │   └── credits.astro       libraries and their licences
│   │   ├── 404.astro           for wrong addresses
│   │   ├── sitemap.xml.ts      list of all pages for Google
│   │   └── robots.txt.ts
│   └── styles/
├── scripts/
│   ├── spec-sources.ts         makes SPEC-SOURCES.md
│   ├── share-image.ts          makes share.png
│   ├── rule-alerts.ts          tells us when an official document changes
│   └── rule-alerts.json        what it saw last time
├── tests/
│   ├── engine/
│   └── browser/
├── package.json
└── wrangler.jsonc              Cloudflare settings
```

Adding an exam later means adding **one file** in `src/data/exams/`, plus the texts of
any new rule or note in the three language files.

## 9. Build steps

You approve each phase before the next one starts.

| Phase | What happens | Done when |
|---|---|---|
| **0. Setup** | Update Node.js, create the project with its own Git repository | An empty page opens on your computer |
| **1. Exam rules** | Verify IBPS, RBI and SBI; write every exam's rule file with source and date | You can read every rule and its official link |
| **2. Image engine** | Resize, KB fitting, signature cleaning, checks | Automatic tests pass for every exam |
| **3. First usable tool** | Simple screens for SEBI/NABARD; you try both signature fixes on the real portal | A file made by our tool is accepted by the portal |
| **4. All exams and design** | Remaining exams, SSC live-photo guide, phone-first design | Works on a real Android phone and an iPhone |
| **5. Launch** | Security rules, privacy page, library credits, publish on Cloudflare | Public link works, airplane-mode test passes |
| **6. After launch** | Alerts when an official document changes, Hindi and Marathi, background change, face-coverage check | All tests pass, you like it, and it is published |
| **7. Your wishes** | Day and night mode, custom KB and ratio, few words, pictures and movement, pages that Google can find | All tests pass, you like it, and it is published |

**Why SEBI/NABARD first:** SEBI says its detailed Grade A notice comes on
29 January 2027. NABARD Grade A registration is open from 23 December 2026 to
11 January 2027, so it is the first real portal we can try.

## 10. Risks

| Risk | What we do |
|---|---|
| Exams change their rules | Dated sources, change alerts, re-check each new notice |
| We cannot automatically test real portals | You test on real forms; users can report a rejection |
| Mistaken for a government website | Clear "not an official website" notice, no emblems or government logos |
| Old phones run out of memory on big photos | Shrink very large photos first |
| iPhone HEIC photos | You test on a real iPhone; add a converter only if needed |
| A portal refuses a photo with a changed background | Offered only when needed, with a clear warning, and the original stays selected |
| A wrong word in Hindi or Marathi | A native reader checks the texts. Tests make sure that no number differs |
| A portal rejects a file we marked as passing | Never promise acceptance; say "All checks passed" and that the exam website decides |

### What the image engine cannot do yet

- Signatures have only been tested with pictures drawn by code, and photos with 29
  portraits from the internet. We have not tested it with your own phone photos.
- The user must crop so that only plain paper is visible. It warns about a table
  edge, but it treats ruled lines as ink.
- The face checks are estimates. UPSC does not say how it measures its 75%.
- A new background is not perfect. Look closely at loose hair, thin veils and dark
  shadows next to a turban.
- It does not check ears, glasses, caps or closed eyes. The rules on the page list them.
- On the custom page, very large sizes are slow. 2400 x 3000 pixels took 11 seconds on this
  computer, and a phone needs longer. Normal form sizes take a few seconds.

## 11. Before Phase 0

1. **Node.js must be updated.** This computer has 20.11.1; Astro 7 needs 22.23.4 or newer.
2. **The project needs its own Git repository**, apart from all other files on the
   computer. Done.
3. **Pick a name.** Done: "Exam Photo Tool". It avoids words like "gov" or
   "sarkari" that suggest an official site.

## 12. Sources

- SSC CGL 2026 notice: https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_adv_cgl_2026.pdf (paragraphs 9.3-9.6 and the annexure)
- UPSC photo and signature instructions: https://upsconline.nic.in/caf/assets/PDF/instruction-photo-signature-upload-upsc.pdf
- UPSC FAQ (read through search results only): https://upsconline.gov.in/upsc/OTRP/candidate/faq.php
- MPSC instructions: https://mpsconline.gov.in/downloads/Instructions-for-Filling-the-Application-Form.pdf
- SEBI 2025 upload guide: https://ibpsreg.ibps.in/sebisep25/uploads/loadpdf.php?file=k7m5p+fQ15e7v83c1M7VnJ6V2sm0cN7Yk6ed13A%3D&t=1LHArOLA2di0yczXwNDa083LmNWypw%3D%3D
- NABARD Assistant Manager 2025 upload guide: https://ibpsreg.ibps.in/nbardamoct25/uploads/loadpdf.php?file=k7m5p+fQ15e2vMzlxcrS2czanJp9sc%2FKYaao1bWrpok%3D&t=1LHArOLA2di0yczXwNDa083LmNWypw%3D%3D
- Another NABARD recruitment, September 2025 (same sizes): https://ibpsreg.ibps.in/nabardsep25/uploads/loadpdf.php?file=k7m5p+fQ15e2u83U083Yz9mYn5S+pdGTpaeV6Kqlcg%3D%3D&t=1LHArOLA2di0yczXwNDa083LmNWypw%3D%3D
- SEBI Grade A 2026 advance notice: https://www.sebi.gov.in/sebi_data/careerfiles/dec-2026/1798022178792.pdf
- All exam rule sources: [SPEC-SOURCES.md](SPEC-SOURCES.md)
- Competitors read: examresizer.vercel.app, examdetail.in, docset.in, onlineresult.in, examformtools.in, photosignresizer.netlify.app
- Cloudflare free static hosting: https://developers.cloudflare.com/workers/platform/pricing/
- Vercel free plan terms: https://vercel.com/docs/plans/hobby
- Astro requirements: https://docs.astro.build/en/install-and-setup/
- .in domain prices: https://www.ovhcloud.com/en-in/domains/tld/in/ and https://www.gandi.net/en-IN/domain/tld/in
- Data protection timeline: https://www.india-briefing.com/news/india-dpdp-compliance-timeline-enforcement-2026-27-44740.html/
