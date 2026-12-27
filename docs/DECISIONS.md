# Decisions

Every decision for this project, in one place.

**How to use this file**

- New decisions are added at the bottom of the right table with the next number.
- A decision is never deleted. If we change our mind, mark the old one
  "Replaced by D__" and add a new one.
- "Decided by" shows who made the choice:
  - **You**: you chose it directly.
  - **Plan**: Claude suggested it and you approved it as part of the plan.
  - **Claude**: a technical choice made while building. You can overrule any of these.

Last updated: 27 December 2026

## Product

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D1 | 26 Dec 2026 | Version 1 covers SSC, UPSC, MPSC, NABARD, SEBI, IBPS, RBI and SBI | Bank exams look very close to SEBI/NABARD, so they should add little work | You | Active |
| D2 | 26 Dec 2026 | Free for everyone. No ads. Maybe a donation link later | Clean design and a stronger privacy promise | You | Active |
| D3 | 26 Dec 2026 | English first. Hindi and Marathi later | Faster launch; the text is kept in separate files so languages are easy to add | You | Done in Phase 6. See D87 to D89 |
| D4 | 26 Dec 2026 | Build SEBI and NABARD first | Their detailed notices and forms are the nearest in time | Plan | Active |
| D5 | 26 Dec 2026 | Show the official source and "last checked" date for every rule | Other sites give conflicting numbers with no proof | Plan | Active |
| D6 | 26 Dec 2026 | Show a pass/fail check before download, but never promise the portal will accept the file | We cannot control the portals | Plan | Active |
| D7 | 26 Dec 2026 | Never fake anything. For example, blue ink is not recoloured to black; we ask the user to sign again | Honest, and safer for the student | Plan | Active |
| D8 | 26 Dec 2026 | Every page says it is not a government website. No emblems or government logos | Avoids misleading people | Plan | Active |
| D99 | 27 Dec 2026 | Add a page "Custom size": the user types the KB, and the ratio, pixels or centimetres | You asked for it. It helps with every form that is not on our list | You | Active |
| D100 | 27 Dec 2026 | Every exam gets a coloured picture that we drew ourselves. No official logos | You asked for logos. A law of 2005 limits the use of the State Emblem of India, which many government bodies show. SBI and NABARD warn in public against the use of their logos. With real logos the site would also look like a government website (see D8) | Claude | Active. You can overrule it for a logo whose owner gives you permission in writing |
| D101 | 27 Dec 2026 | Say it in few words. Everything that is not needed at once is folded: all rules, live photo, good to know, official sources | You asked for it. The words of the whole site went down by about a fifth, and an exam page now shows only the most important rules at first | You | Active |
| D102 | 27 Dec 2026 | A good result says "Ready. All checks passed", not "matches the published rules" | Shorter, and more honest: we do not check every rule, for example ears or glasses | Claude | Active |

## Exam rules

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D9 | 26 Dec 2026 | SSC: no photo tool, only a guide for the live photo | The CGL 2026 notice says the photo is captured live | Plan | Active |
| D10 | 26 Dec 2026 | SSC signature: use 6.0 x 2.0 cm, and tell the user about the conflict | The notice gives 6.0 x 2.0 twice and 4.0 x 2.0 once | Plan | Confirmed: CHSL and GD notices also support 6.0 x 2.0. Pixels in D27 |
| D11 | 26 Dec 2026 | UPSC photo: aim for 50-200 KB | Official documents give different limits; this range satisfies all the ones we found | Plan | Confirmed in Phase 1 |
| D27 | 26 Dec 2026 | SSC signature: 709 x 236 px at 300 DPI. One rule file covers CGL, CHSL and GD | This is 6.0 x 2.0 cm at the 300 DPI stated in the GD Constable notice. All three notices agree on 10-20 KB | Claude | Active |
| D28 | 26 Dec 2026 | UPSC photo: 700 x 900 px. UPSC triple signature: 500 x 500 px | Both fit the pixel limits in the UPSC FAQ. The current sheet gives no photo pixel size | Claude | Check on the live portal |
| D29 | 26 Dec 2026 | MPSC: use 300 DPI, so the photo is 413 x 531 px and the signature is 413 x 177 px | MPSC gives only centimetres. 300 DPI is sharp and fits under 50 KB | Claude | Check on the live portal |
| D30 | 26 Dec 2026 | RBI thumb and declaration: use 240 x 240 px and 800 x 400 px | RBI gives no pixel size. These are the sizes other exams on the same portal ask for | Claude | Active |
| D31 | 26 Dec 2026 | Every rule file keeps "what the official document says" apart from "what our tool makes", and explains every choice of ours | Nobody can mistake our choice for an official rule | Claude | Active |
| D32 | 26 Dec 2026 | Only official websites count as sources. If we saw a document only through search results, we say so | Coaching sites contradict each other | Claude | Active |
| D33 | 26 Dec 2026 | Aim for a KB size that is valid whether a portal counts 1 KB as 1000 or 1024 bytes | The documents do not say which one they use. A "20 KB" file could be refused by a few bytes | Claude | Built in Phase 2 |
| D77 | 26 Dec 2026 | `npm run alerts` tells us when an official document changes. It is a command on this computer, not a server | Free, and it needs no account. It compares the 21 source documents with a saved copy of their fingerprint, looks for new notices on the SSC, UPSC, IBPS and SEBI pages, and reminds us of planned re-checks | Claude | Active |
| D78 | 26 Dec 2026 | Alerts never change a rule by themselves. A person reads the document first | Most new notices do not touch the photo rules. An example is the IBPS correction of 23 December 2026 (CSA XVI): only the number of vacancies changed | Claude | Active |
| D79 | 26 Dec 2026 | The alerts do not open RBI's own website, and they say so when a site does not answer | RBI asks visitors to prove that they are human, and we do not go around that. NABARD's site does not answer this computer. Both need a look by hand | Claude | Active |

## Image engine

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D35 | 26 Dec 2026 | Always make "baseline" JPG files, the oldest and most common kind | Some old portals may not open the newer "progressive" kind | Claude | Active |
| D36 | 26 Dec 2026 | Do the resizing with our own code (Lanczos), not the browser's | Same sharp result on every phone | Claude | Active |
| D37 | 26 Dec 2026 | Use the best quality that fits under the KB limit. If a photo is too small in KB, first keep finer colour detail, then pad | Honest quality first. A normal 200 x 230 photo needed this to reach 20 KB | Claude | Active |
| D38 | 26 Dec 2026 | The engine can do both signature fixes: exact 140 x 60 with padding, or 420 x 180 in the same shape. Until we test, it pads | Padding keeps the exact official pixels | Claude | Built. Final choice after your portal test |
| D39 | 26 Dec 2026 | Clean the paper to pure white, but keep the ink's own colour. For thumbs, also keep pale ridges | Follows D7. Pale ridges are part of the thumb impression | Claude | Active |
| D40 | 26 Dec 2026 | A red "fail" is only for things we measure exactly (KB, pixels, DPI, format, no ink found). Blur, background, ink colour and signature count give a "please look" warning | These are estimates and can be wrong | Claude | Active |
| D41 | 26 Dec 2026 | The blur limit is set from drawn test pictures | We have no real photos yet | Claude | Adjust when you try real photos |
| D42 | 26 Dec 2026 | Shrink very large photos to 2400 pixels when opening them, and do heavy work in the background | Old phones do not run out of memory, and the page does not freeze | Claude | Test on a real phone in Phase 4 |
| D43 | 26 Dec 2026 | Test pictures are drawn by code. No real photo or signature is stored in the project | Privacy | Claude | Active |
| D44 | 26 Dec 2026 | Browser tests use the Chrome already on this computer | Nothing extra to download. Firefox and Safari are not covered yet | Claude | Test other browsers before launch |

## Screens

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D45 | 26 Dec 2026 | One page per exam. SEBI and NABARD work now; the others show "Coming soon" | Small steps, as planned | Claude | Replaced by D52 |
| D46 | 26 Dec 2026 | Three steps: choose a picture, select the part to use, get the file | Nobody has to know about KB, pixels or ratios | Claude | Active |
| D47 | 26 Dec 2026 | Show both signature versions with a plain explanation. "Exact size" is chosen first; the larger one is saved as `signature-large.jpg` | We cannot know which one the form accepts before you test it. We also say openly that empty data is added | Claude | Final choice after your portal test |
| D48 | 26 Dec 2026 | No download when an exact rule fails. Yellow warnings still allow a download | A file that breaks a rule helps nobody, but our estimates can be wrong | Claude | Active |
| D49 | 26 Dec 2026 | Warn when something dark touches the edge of the selected part | A table edge would be treated as ink | Claude | Active |
| D50 | 26 Dec 2026 | Clear the picture from memory when the user switches to another kind of file | Privacy, and less memory on old phones | Claude | Active |
| D51 | 26 Dec 2026 | Use Cropper.js 1.7, not the newer version 2 | It already keeps the frame inside the picture and works with touch | Claude | Active |
| D52 | 26 Dec 2026 | All eight exams are open. Each card on the home page lists the files that form needs | Students see at once what they have to prepare | Claude | Replaced in part by D104: the cards no longer list the files |
| D53 | 26 Dec 2026 | The SSC page makes the signature only. For the photo it has a guide, not a tool | SSC takes the photo live in the form. A "SSC photo" file would be useless | Claude | Active |
| D54 | 26 Dec 2026 | The guide uses our own simple drawings, not SSC's example photos | Those photos show a real person and are not ours. SSC gives no captions, so the page says that ours are our own | Claude | Active |
| D55 | 26 Dec 2026 | Keep SSC's rules and our own tips in separate lists | Nobody should mistake our advice for an official rule | Claude | Active |
| D56 | 26 Dec 2026 | Add four rules from Annexure III of SSC's GD notice: bright and not blurred, wear a shirt, look the same on exam day, and fill 80% of the signature box | We found this annexure in Phase 4. It lists the main reasons for rejection. We show them for all SSC exams and say that they come from the GD notice | Claude | Active |
| D57 | 26 Dec 2026 | Warn when a signature looks sideways | Five of the eight rejected signatures in SSC's examples are sideways | Claude | Active |
| D58 | 26 Dec 2026 | Offer the larger signature only where the guide calls its pixel size "preferred" | For SSC, UPSC and MPSC a larger file could break the rules | Claude | Active |
| D59 | 26 Dec 2026 | Show why we chose a pixel size when the official document gives none | UPSC and MPSC give no exact pixels, and SSC gives only centimetres. We should be open about our choice | Claude | Active |
| D60 | 26 Dec 2026 | On phones, show two buttons: Choose a picture, and Take a picture. Computers show only the first | Some phones do not offer the camera in the gallery window | Claude | Active |
| D61 | 26 Dec 2026 | After a download, a green button leads to the next file | Five exams need four files. Nobody should scroll back up to find the next one | Claude | Active |
| D62 | 26 Dec 2026 | Buttons are at least 44 pixels high, and the crop corners have a larger invisible touch area | Easy to press with a finger. An automatic test checks the buttons on every page | Claude | Active |
| D63 | 26 Dec 2026 | Open pictures with the browser's normal image loader, not the newer `createImageBitmap` | Older iPhones may not support the newer way with turned photos. Not yet tested on an iPhone | Claude | Active |
| D64 | 26 Dec 2026 | Show a clear message when a browser cannot open an iPhone HEIC photo | Better than a general error. Whether we need a converter is still open | Claude | Active |
| D65 | 26 Dec 2026 | `npm run phone` opens the site to the home Wi-Fi, only while it runs | The easiest way to test on a real phone before launch | Claude | Active |
| D80 | 26 Dec 2026 | The tool finds the face and puts the frame around it. The user can still move it | Getting the frame right was the hardest step on a phone | Claude | Active |
| D81 | 26 Dec 2026 | Check the face: one clear face, large enough, whole head inside, looking straight. These checks warn, but never block | They are estimates. On the nine example photos in UPSC's own instructions (February 2026) our size check agrees with UPSC every time: the accepted faces fill 47% and 50% of the photo by our measure, the ones refused as too small 32% or less | Claude | Active |
| D82 | 26 Dec 2026 | Offer a new background only when the background check warns, and only as a choice. The original stays selected | No official document we read says if a changed background is accepted. One other website reports that IBPS refused photos as "AI generated". So a new photo in front of a wall is the better advice, and the page says this first | Claude | Active |
| D83 | 26 Dec 2026 | Change only what is behind the person. Never the face, the skin or the clothes | It must stay a true photo (see D7). UPSC also compares it with a live photo, and the page says so there | Claude | Active |
| D84 | 26 Dec 2026 | A changed background always shows "Please check", never only green ticks | Loose hair, thin veils and shadows next to a turban can still look cut out | Claude | Active |
| D85 | 26 Dec 2026 | White is offered for all exams, except MPSC, where it is blue | MPSC asks for one solid colour, best blue, green or red. The others ask for white or a light colour | Claude | Active |
| D86 | 26 Dec 2026 | Before the tool warns about a background, it checks which parts are hair | In a tight UPSC photo, wide hair on a white wall caused a false warning and an offer nobody needed. On our 29 test portraits, no white wall gives a false warning now | Claude | Active |
| D87 | 26 Dec 2026 | Hindi and Marathi have their own addresses, `/hi/` and `/mr/`, and a language switch on every page | Search engines can find each language, and nothing must be saved in the browser | Claude | Active |
| D88 | 26 Dec 2026 | Use everyday words, and keep KB, JPG, pixel sizes and exam names as they are on the form | Students must recognise the words on the real form. Claude wrote the translations. A native reader should still check them | Claude | Active |
| D89 | 26 Dec 2026 | All notes from the rule files are translated too. Titles of official documents stay as they are | A note such as "three signatures" matters as much as the buttons. A test checks that every number is the same in all languages | Claude | Active |
| D95 | 27 Dec 2026 | Add a day and night mode, with a button at the top of every page | You asked for it. Many students work in the evening | You | Active |
| D96 | 27 Dec 2026 | Without a press on the button, the page follows the phone or computer | Most people already chose light or dark there | Claude | Active |
| D97 | 27 Dec 2026 | Night mode never touches the pictures or the finished file | Students must see the true colours. A test makes the same photo in both modes and compares the files | Claude | Active |
| D103 | 27 Dec 2026 | Show that the site can be trusted with facts, not with borrowed signs: "Never uploaded", "Rules from official notices", "Free, no login", and the date of the last rule check at the top of every exam page | You want the site to look legitimate. Each of these can be checked by the visitor | Claude | Active |
| D104 | 27 Dec 2026 | The cards on the home page show only the picture and the name of the exam | All eight exams now fit on one phone screen. The exam page lists the files | Claude | Active. Replaces D52 in part |
| D105 | 27 Dec 2026 | Movement uses only styles, no library. It ends by itself, and it is off for people who turned movement off on their device | It costs Rs 0, adds almost nothing to load and does not slow down old phones. Tests check that it ends | You | Active |
| D106 | 27 Dec 2026 | The custom page gives no opinion about the face or the background, and never says "official" | We do not know the rules of that form. It checks only what the user typed, and whether the picture is sharp | Claude | Active |
| D107 | 27 Dec 2026 | For a ratio, the tool chooses the pixels from the KB. Limits: 5 to 5000 KB, 20 to 3000 pixels per side, ratio up to 10 : 1. If a picture cannot reach the smallest KB, empty data is added, and we say so | A sharp picture that fits, without a calculation by the user. The limits keep old phones safe | Claude | Active |
| D110 | 27 Dec 2026 | The tool accepts no input until its code has loaded. While a new file is being made after a change, the old file cannot be downloaded | Tests found both problems. On a slow connection, a field could show 40 KB while the tool still used 50 KB. Now the numbers on the screen always belong to the file | Claude | Active |

## Technology and privacy

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D12 | 26 Dec 2026 | No backend server. All image work happens on the user's device | Free, fast, and we never receive anyone's photo or signature | Plan | Active |
| D13 | 26 Dec 2026 | No third-party scripts, trackers or outside fonts | Keeps the privacy promise true. An automatic test checks for them | Plan | Active |
| D14 | 26 Dec 2026 | Host on Cloudflare Workers static assets | Free, with no cap on static file requests | Plan | Active |
| D15 | 26 Dec 2026 | Start on a free address. Buy a domain only after the tool works | Launch cost stays at Rs 0 | Plan | Active |
| D16 | 26 Dec 2026 | Astro, TypeScript, Preact and plain CSS | Light pages that load fast on cheap phones | Plan | Active |
| D17 | 26 Dec 2026 | MozJPEG for compression | Better quality per KB, and the same result on every phone | Plan | Active |
| D18 | 26 Dec 2026 | One data file per exam | Adding or correcting an exam means changing one file | Plan | Active |
| D19 | 26 Dec 2026 | Use Node.js 24, not the newest 26 | Works with Astro, and is a smaller jump for the Angular CLI on this computer | Claude | Active |
| D20 | 26 Dec 2026 | Use TypeScript 6, not 7 | Astro's code checker does not support version 7 yet | Claude | Active |
| D21 | 26 Dec 2026 | Lock exact library versions, and add a library only when a phase needs it | Fewer surprises and fewer security risks | Claude | Active |
| D26 | 26 Dec 2026 | Accept 5 known security warnings (2 high, 3 moderate) in `svgo`, a tool inside Astro, for now | It only runs on our own files while building and is never sent to visitors. The offered automatic fix would downgrade Astro from 7 to 5 | Claude | Now 9 warnings (2 high, 7 moderate) with the same cause, because Preact's build tools use it too. Checked again for the launch: still the same 9, none reaches visitors, and there is still no safe fix |
| D66 | 26 Dec 2026 | The browser blocks the site from sending data to any other website. Pages and the background worker each have their own rules | This makes the privacy promise more than words. A test tries 9 ways of sending data out, and all are blocked. With the rules switched off, all 9 get through | Claude | Active |
| D67 | 26 Dec 2026 | Each page lists the exact scripts that may run. No "unsafe" exceptions on pages | Even a script that somebody manages to add would not run | Claude | Active |
| D68 | 26 Dec 2026 | Load the whole engine when an exam page opens, and let browsers keep these files for a year | The tool then works in airplane mode, and the first file is made faster. It costs one download of about 250 KB before compression | Claude | Active, but "a year" is replaced by D94 |
| D69 | 26 Dec 2026 | The privacy page says what Cloudflare sees, such as the IP address | "We collect nothing" is true for us, but the host of every website receives technical details. We should say so | Claude | Active |
| D70 | 26 Dec 2026 | The privacy page tells people to delete their files on a shared computer | Many students use cyber cafes. There, the Downloads folder is the biggest privacy risk | Claude | Active |
| D71 | 26 Dec 2026 | The credits page shows the full licence of every library that reaches visitors | The licences ask for it. A test fails if a new library is missing | Claude | Active |
| D72 | 26 Dec 2026 | Publish with Cloudflare's own tool, `wrangler`. Visitor logs are off, and there is only one public address | It is the standard way. `npm run deploy` publishes only if all checks pass | Claude | Active |
| D73 | 26 Dec 2026 | Test the tool on the finished site with Cloudflare's local server, no longer on the development server | The security rules only exist there, so this tests what students really get | Claude | Active |
| D74 | 26 Dec 2026 | The website's name is "Exam Photo Tool" | It says what the site does. A quick search found no other site with this name. It can be changed later | You (kept Claude's suggestion) | Active |
| D75 | 26 Dec 2026 | The public address is https://exam-photo-tool.examsphotosresize.workers.dev | The account name `examsphotosresize` does not show who runs the site. If it changes, old links stop working | You | Active |
| D76 | 26 Dec 2026 | The privacy page also says that browsers may report loading errors to Cloudflare | Cloudflare adds this to every website it delivers. We only saw it after publishing. No pictures are involved | Claude | Active |
| D90 | 26 Dec 2026 | Use two small Google models (MediaPipe) for finding the face and the person, and run them with our own code | The ready-made libraries are 11 to 15 MB. The two models together are about 480 KB, their licence (Apache 2.0) allows it, and our code gives the same answers as a well-known library (OpenCV) | Claude | Active |
| D91 | 26 Dec 2026 | The models come from our own website and load with the exam page | The face check and the new background then also work in airplane mode, and the privacy promise does not change | Claude | Active |
| D92 | 26 Dec 2026 | If a model cannot load, the tool still makes the file, without the face checks | A weak connection must not stop anybody | Claude | Active |
| D93 | 26 Dec 2026 | Publish the Phase 6 version | You approved it. The translations can still be corrected later with a normal publish | You | Active |
| D94 | 26 Dec 2026 | Browsers keep the tool's files for one hour, no longer for a year. After that they still use them, and look for a newer answer at the same time | Right after publishing, a new file can be "not found" for a moment. Browsers would have kept that answer for a year too, and the tool would have stayed broken for that visitor. In browsers that do not know the second part of the rule, airplane mode works for one hour after opening the page | Claude | Active |
| D98 | 27 Dec 2026 | The browser may save one thing: the choice of night mode, and only after a press on the button. If the choice is the same as the device, nothing is saved | Without this, the choice would be lost on every new page. The privacy page says so | Claude | Active |
| D108 | 27 Dec 2026 | Help Google find the pages: an own title and description for every page with the real sizes, a list of all pages (`sitemap.xml`), `robots.txt`, and links between the three languages | You want students to find the site with a search such as "SSC photo". This is free and needs no tracking | Claude | Active. You still have to add the site to Google Search Console. See `LAUNCH.md` |
| D109 | 27 Dec 2026 | Links that people share show a picture of our home page (`share.png`) | Students share links in WhatsApp groups. A link with a clear picture looks more serious | Claude | Active |
| D111 | 27 Dec 2026 | Publish the Phase 7 version: custom size, fewer words, exam pictures, movement, pages for Google | You approved it | You | Active |
| D112 | 27 Dec 2026 | Every page carries the code of Google Search Console | It shows Google that the website is yours. It is only a code: it loads nothing from Google and does not follow visitors. It must stay on the site | You | Active |

## Way of working

| No. | Date | Decision | Why | Decided by | Status |
|---|---|---|---|---|---|
| D22 | 26 Dec 2026 | Claude builds in small steps and explains simply. You test and approve each phase | Your preference | You | Active |
| D23 | 26 Dec 2026 | The plan in `PLAN.md` is approved, and Phase 0 has started | You approved it | You | Active |
| D24 | 26 Dec 2026 | The project has its own Git repository | It stays apart from all other files on the computer | Plan | Active |
| D25 | 26 Dec 2026 | Record all decisions in this file | So we can keep track | You | Active |
| D34 | 26 Dec 2026 | `SPEC-SOURCES.md` is made automatically from the rule files | The readable list and the real rules can never disagree. A test checks this | Claude | Active |
| D113 | 27 Dec 2026 | Phase 3 is finished: the real NABARD form accepted all files from our tool | This was its goal in the plan. You reported it from a real application. Forms of other exams are not tested | You | Active |
| D114 | 27 Dec 2026 | Get an own `.in` address. Hosting stays free on Cloudflare | Easier to remember, and it looks more trustworthy. It costs about Rs 550 to 1,100 a year | You | Postponed by you: no purchase for now. The free address stays |
| D115 | 27 Dec 2026 | The project is public on GitHub: https://github.com/nitin400/exam-photo-tool | You asked for it. It is also a safe copy of the project, and everybody can check that no picture is sent anywhere | You | Active |
| D116 | 27 Dec 2026 | No licence for now: people may read the code, but not reuse it. Uploads to GitHub use GitHub's hidden email address, not your own | A licence can be added later, but not taken back. A public email address attracts spam | Claude | You can change both |

## Still to decide

| Question | Needed by |
|---|---|
| Who reads the Hindi and Marathi texts once, as a native reader? | Best before you tell many people |
| Should the rule alerts run by themselves every week? | When you like. Until then, run `npm run alerts` about once a week |
| Which signature fix is the default for SEBI/NABARD: sharper 420 x 180 px, or exact 140 x 60 px with padding? | Your portal test. See `PORTAL-TEST.md` |
| Do we need a converter for iPhone HEIC photos? | Your iPhone test. See `PHONE-TEST.md` |
| Which name, if we buy an address later (D114)? The list is not public. It is in `private-notes/names.md` on your computer | When you like. Check again then, a free name can be gone |
| Do we show a contact address on the privacy page? Which one? | Before you tell many people |
| Has Google read `sitemap.xml`? On 27 December 2026 it showed "Couldn't fetch", but it can reach the home page | Look again on 3 January 2027. If it still fails, think about an own `.in` address |
| Should the tool try again when the face model does not load, and say so when it could not check the face? Today it says "All checks passed" without the face checks | When you like. Seen once in a test on the public website, most likely after a short connection break |
| Do we add a donation link? | After launch |
