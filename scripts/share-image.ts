import { chromium } from "@playwright/test";

// Makes public/share.png, the picture that WhatsApp and others show next to a
// link to this website. It is a photo of our own home page, in English.
// Run "npm run dev" first, then "npm run share-image".
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: 600, height: 315 },
  deviceScaleFactor: 2,
  colorScheme: "light",
  reducedMotion: "reduce",
});
await page.goto("http://localhost:4321/");
await page.addStyleTag({
  content: `
    header, footer, h2, .wide, .hero p { display: none !important; }
    main.page-width { padding: 24px 30px !important; }
    .hero { grid-template-columns: 1fr 165px !important; margin: 0 0 10px !important; }
    h1 { font-size: 31px !important; }
    .promises { margin-bottom: 16px !important; font-size: 13px !important; gap: 4px 16px !important; }
    .exams { grid-template-columns: repeat(4, 1fr) !important; gap: 8px !important; }
    .card { padding: 6px !important; gap: 8px !important; }
    .badge { width: 34px !important; height: 34px !important; }
    .card strong { font-size: 14px !important; }
  `,
});
await page.screenshot({ path: "public/share.png" });
await browser.close();
