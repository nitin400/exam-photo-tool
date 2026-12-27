import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { readExams } from "../../scripts/spec-sources";
import hi from "../../src/i18n/hi.json" with { type: "json" };
import mr from "../../src/i18n/mr.json" with { type: "json" };
import type { Upload } from "../../src/data/schema";
import { readJpeg } from "../../src/engine/jpeg";
import { turnRight, whitePixels, type Pixels } from "../../src/engine/pixels";
import { pixel } from "../engine/helpers";
import {
  Ink,
  blur,
  declarationPaper,
  paper,
  portrait,
  signaturePaper,
  threeSignatures,
  thumbPaper,
} from "../engine/samples";
import { openJpeg } from "../engine/setup";
import { asFile } from "./pictures";

// Uses the website like a student does: choose, crop, download.

// Every step has two file buttons: the gallery first, then the camera.
const gallery = (page: Page) => page.locator("input[type=file]").first();
const makeButton = (page: Page) => page.getByRole("button", { name: "Make my file" });

async function open(page: Page, exam = "nabard") {
  await page.goto(`/exams/${exam}/`);
  // The page is ready for clicks once Preact has taken over.
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
}

async function add(page: Page, kind: RegExp, picture: Pixels) {
  await page.getByRole("radio", { name: kind }).check();
  await gallery(page).setInputFiles(await asFile(picture));
  await expect(makeButton(page)).toBeEnabled();
}

async function download(page: Page) {
  const started = page.waitForEvent("download");
  await page.getByRole("link", { name: /^Download/ }).click();
  const file = await started;
  const bytes = new Uint8Array(readFileSync(await file.path()));
  return { name: file.suggestedFilename(), bytes, facts: readJpeg(bytes) };
}

// Large enough for UPSC, where only the part around the face is used.
const LARGE = { width: 1200, height: 1600 };

function draw({ type, official: { rules } }: Upload): Pixels {
  if (type === "photo") return portrait(rules.includes("solid-background") ? [70, 120, 190] : [244, 244, 242], LARGE);
  if (rules.includes("three-signatures")) return threeSignatures({ phonePhoto: true });
  const papers = { signature: signaturePaper, thumb: thumbPaper, declaration: declarationPaper };
  return papers[type]({ phonePhoto: true });
}

for (const { id, uploads } of readExams()) {
  test(`${id}: every file downloads with the right name, size and KB`, async ({ page, baseURL }) => {
    const outside: string[] = [];
    page.on("request", (request) => {
      const local = /^(data|blob):/.test(request.url()) || request.url().startsWith(baseURL!);
      if (!local || request.method() !== "GET") outside.push(request.url());
    });
    await open(page, id);
    for (const [index, upload] of uploads.entries()) {
      const { official, output } = upload;
      if (index > 0) await page.getByRole("button", { name: /^Next: / }).click();
      await gallery(page).setInputFiles(await asFile(draw(upload)));
      await makeButton(page).click();
      await expect(page.getByRole("heading", { name: "Ready. All checks passed" })).toBeVisible();
      const file = await download(page);
      expect(file.name).toBe(output.fileName);
      expect([file.facts!.width, file.facts!.height]).toEqual([output.pixels.width, output.pixels.height]);
      expect(file.bytes.length).toBeGreaterThanOrEqual((official.kb.min ?? 0) * 1024);
      expect(file.bytes.length).toBeLessThanOrEqual(official.kb.max * 1000);
      // A larger version would break the rules where the pixels are not "preferred".
      if (!official.pixels) await expect(page.getByRole("radio", { name: /^Sharper/ })).toHaveCount(0);
    }
    await expect(page.getByText("All your files are ready.")).toBeVisible();
    expect(outside).toEqual([]);
  });
}

test("SSC: says there is no photo upload, and shows the live-photo guide", async ({ page }) => {
  await open(page, "ssc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("SSC signature and live photo");
  await expect(page.getByRole("radio")).toHaveCount(0);
  await page.getByRole("link", { name: /No photo upload/ }).click();
  await expect(page.getByRole("heading", { name: "Your photo is taken live in the form" })).toBeInViewport();
  await expect(page.locator("#live-photo figure")).toHaveCount(6);
});

test("UPSC: asks for three signatures, and notices when there is only one", async ({ page }) => {
  await open(page, "upsc");
  await page.getByRole("radio", { name: /^Signature/ }).check();
  await expect(page.getByText("Sign three times, one below the other")).toBeVisible();
  await add(page, /^Signature/, signaturePaper({ phonePhoto: true }));
  await makeButton(page).click();
  await expect(page.getByText("We did not count three signatures.")).toBeVisible();
});

test("offers both signature versions, with different file names", async ({ page }) => {
  await open(page);
  await add(page, /^Signature/, signaturePaper({ phonePhoto: true }));
  await makeButton(page).click();
  await expect(page.getByRole("radio", { name: /^Exact size/ })).toBeChecked();

  await page.getByRole("radio", { name: /^Sharper/ }).check();
  await expect(page.getByRole("link", { name: "Download signature-large.jpg" })).toBeVisible();
  const large = await download(page);
  expect([large.name, large.facts!.width, large.facts!.height]).toEqual(["signature-large.jpg", 420, 180]);
  expect(large.bytes.length).toBeGreaterThanOrEqual(10 * 1024);
  expect(large.bytes.length).toBeLessThanOrEqual(20 * 1000);
  await expect(page.getByText("larger than the official 140 × 60 pixels")).toBeVisible();

  await page.getByRole("radio", { name: /^Exact size/ }).check();
  await expect(page.getByRole("link", { name: "Download signature.jpg" })).toBeVisible();
});

test("uses only the selected part, and remembers it", async ({ page }) => {
  // A signature with a dark table edge on its right side.
  const ink = new Ink(1300, 700).signature(150, 180, 800, 330).line([[1270, 0], [1270, 699]], 60);
  await open(page);
  await add(page, /^Signature/, paper(ink, { phonePhoto: true }));
  await page.locator(".crop").press("+"); // include the edge
  await page.locator(".crop").press("+");
  await makeButton(page).click();
  await expect(page.getByText("Something dark touches the edge")).toBeVisible();

  await page.getByRole("button", { name: "Change the selection" }).click();
  await expect(makeButton(page)).toBeEnabled();
  // Drag the right side of the frame to the left with the mouse.
  const handle = (await page.locator(".cropper-point.point-e").boundingBox())!;
  const crop = (await page.locator(".crop").boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(crop.x + crop.width * 0.85, handle.y, { steps: 5 });
  await page.mouse.up();
  await makeButton(page).click();
  await expect(page.getByRole("heading", { name: "Ready. All checks passed" })).toBeVisible();
});

test("starts with the frame around the face, wherever it is in the photo", async ({ page }) => {
  // The person stands on the right side of a wide photo.
  const wide = whitePixels(3000, 1600);
  const person = portrait([244, 244, 242], LARGE);
  for (let y = 0; y < 1600; y++) wide.data.set(person.data.subarray(y * 4800, (y + 1) * 4800), (y * 3000 + 1750) * 4);
  await open(page, "upsc");
  await add(page, /^Photo/, wide);
  await expect(page.getByText("We framed your face.")).toBeVisible();
  const crop = (await page.locator(".crop").boundingBox())!;
  const frame = (await page.locator(".cropper-crop-box").boundingBox())!;
  const middle = (frame.x + frame.width / 2 - crop.x) / crop.width;
  expect(middle).toBeGreaterThan(0.74); // the face is at 78% of the width
  expect(middle).toBeLessThan(0.82);
  await makeButton(page).click();
  await expect(page.getByText("Face large enough")).toBeVisible();
  await expect(page.locator(".report .warn").filter({ hasText: "face" })).toHaveCount(0);
});

test("warns when the face is too small, and says how to fix it", async ({ page }) => {
  await open(page, "upsc");
  await add(page, /^Photo/, portrait([244, 244, 242], LARGE));
  for (let i = 0; i < 12; i++) await page.locator(".crop").press("+");
  await makeButton(page).click();
  await expect(page.getByText("Your face looks too small.")).toBeVisible();
  await page.getByRole("button", { name: "Change the selection" }).click();
  await expect(page.getByText("Put your face inside the oval.")).toBeVisible();
});

test("offers a new background only when it is needed, and can take it back", async ({ page }) => {
  await open(page);
  await add(page, /^Photo/, portrait([244, 244, 242], LARGE));
  await makeButton(page).click();
  await expect(page.getByRole("heading", { name: "Ready. All checks passed" })).toBeVisible();
  await expect(page.getByText("Which background?")).toHaveCount(0);

  await page.getByRole("button", { name: "Use another picture" }).click();
  await add(page, /^Photo/, portrait([150, 60, 50], LARGE));
  await makeButton(page).click();
  await expect(page.getByText("The background may not follow the rules.")).toBeVisible();
  await expect(page.getByText("A new photo at a plain wall is safer.")).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Keep the original/ })).toBeChecked();
  const corner = async () => {
    const { bytes } = await download(page);
    return pixel(await openJpeg(bytes), 3, 3);
  };
  expect((await corner())[0]!).toBeLessThan(170);

  await page.getByRole("radio", { name: /^Change it to plain white/ }).check();
  await expect(page.getByText("Background changed by this tool")).toBeVisible();
  await expect(page.getByText("The background may not follow the rules.")).toHaveCount(0);
  expect(Math.min(...(await corner()))).toBeGreaterThan(250);
  // It stays a warning, so nobody uploads it without a look.
  await expect(page.getByRole("heading", { name: "please check the marked points" })).toBeVisible();

  await page.getByRole("radio", { name: /^Keep the original/ }).check();
  await expect(page.getByText("The background may not follow the rules.")).toBeVisible();
  expect((await corner())[0]!).toBeLessThan(170);
});

for (const [code, texts] of [["hi", hi], ["mr", mr]] as const) {
  test(`the whole tool speaks ${code === "hi" ? "Hindi" : "Marathi"}`, async ({ page }) => {
    await page.goto("/exams/upsc/");
    await page.getByRole("link", { name: code === "hi" ? "हिन्दी" : "मराठी" }).click();
    await expect(page).toHaveURL(new RegExp(`/${code}/exams/upsc/$`));
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);

    // Every word on the screen must be translated. Only names stay in English.
    const english = async () =>
      (await page.locator(".tool").innerText())
        .split("\n")
        .filter((line) => /[a-z]{3}/i.test(line) && !/[\u0900-\u097f]/.test(line));
    expect(await english()).toEqual([]);
    await gallery(page).setInputFiles(await asFile(portrait([150, 60, 50], LARGE)));
    await expect(page.getByText(texts["crop.framed"])).toBeVisible();
    const make = page.getByRole("button", { name: texts["crop.button"] });
    await expect(make).toBeEnabled();
    expect(await english()).toEqual([]);
    await make.click();
    await expect(page.getByRole("heading", { name: texts["result.look"] })).toBeVisible();
    await expect(page.getByText(texts["check.background.help"])).toBeVisible();
    expect(await english()).toEqual([]);
    await page.getByRole("radio", { name: texts["background.white"] }).check();
    await expect(page.getByText(texts["check.background-changed.help"])).toBeVisible();
    const started = page.waitForEvent("download");
    await page.getByRole("link", { name: texts["result.download"].replace("{file}", "photo.jpg") }).click();
    expect((await started).suggestedFilename()).toBe("photo.jpg"); // the form may check the name
    await page.getByRole("button", { name: texts["result.next"].replace("{file}", texts["upload.signature"]) }).click();
    await expect(page.getByText(texts["choose.three"])).toBeVisible();
    expect(await english()).toEqual([]);
  });
}

test("turns a sideways signature", async ({ page }) => {
  await open(page);
  await add(page, /^Signature/, turnRight(signaturePaper({ phonePhoto: true })));
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Turn picture" }).click();
    await expect(makeButton(page)).toBeEnabled();
  }
  const { width, height } = (await page.locator(".cropper-crop-box").boundingBox())!;
  expect(width).toBeGreaterThan(height);
  await makeButton(page).click();
  await expect(page.getByRole("heading", { name: "Ready. All checks passed" })).toBeVisible();
});

test("explains problems instead of giving a bad file", async ({ page }) => {
  await open(page);
  await add(page, /^Signature/, paper(new Ink(1300, 700), { phonePhoto: true }));
  await makeButton(page).click();
  await expect(page.getByText("No ink found.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Download/ })).toHaveCount(0);

  await add(page, /^Photo/, blur(portrait([70, 120, 190]), 11));
  await makeButton(page).click();
  await expect(page.getByRole("heading", { name: "please check the marked points" })).toBeVisible();
  await expect(page.getByText("Looks blurred.")).toBeVisible();
  await expect(page.getByText("The background may not follow the rules.")).toBeVisible();

  await page.getByRole("button", { name: "Use another picture" }).click();
  await gallery(page).setInputFiles({ name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert")).toHaveText("We cannot open this file. Please choose a JPG or PNG picture.");
  await gallery(page).setInputFiles({ name: "IMG_1.HEIC", mimeType: "image/heic", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert")).toContainText("HEIC");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  const fits = async (page: Page) => {
    const { width, small } = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      small: [...document.querySelectorAll("button, input[type=text], .button, .choice, .segments span, summary, .exams a, .back, .checked, header a, footer a")]
        .filter((element) => element.getClientRects().length > 0 && element.getBoundingClientRect().height < 44)
        .map((element) => element.textContent),
    }));
    expect(width).toBeLessThanOrEqual(320);
    expect(small, "too small for a finger").toEqual([]);
  };

  for (const language of ["", "/hi", "/mr"]) {
    test(`every page fits, with buttons large enough for a finger ${language}`, async ({ page }) => {
      const exams = readExams().map(({ id }) => `/exams/${id}/`);
      for (const path of ["/", ...exams, "/custom/", "/privacy/", "/credits/", "/missing/"]) {
        await page.goto(language + path);
        await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
        await fits(page);
      }
    });
  }

  test("works with touch, and scrolls to each new step", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /^UPSC/ }).tap();
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    await expect(page.getByText("Take a picture", { exact: true })).toBeVisible();
    await expect(page.locator("input[capture=environment]")).toHaveCount(1);
    await gallery(page).setInputFiles(await asFile(portrait([244, 244, 242], LARGE)));
    await expect(page.getByRole("heading", { name: "Select the part to use" })).toBeInViewport();
    await expect(makeButton(page)).toBeInViewport();
    await expect(makeButton(page)).toBeEnabled();
    await fits(page);

    // Drag a corner of the frame with one finger. The page itself must not move.
    const box = page.locator(".cropper-crop-box");
    const before = (await box.boundingBox())!;
    const scrolled = await page.evaluate(() => scrollY);
    const corner = { x: before.x + before.width - 3, y: before.y + before.height - 3 };
    const finger = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", by = 0) =>
      finger.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: corner.x - by, y: corner.y - by }],
      });
    await touch("touchStart");
    for (const by of [15, 30, 45, 60]) await touch("touchMove", by);
    // Rest before lifting, like a hand that places a corner. Without the rest,
    // Chrome sees a swipe and uses the next tap to stop it, on any page.
    await page.waitForTimeout(120);
    await touch("touchMove", 60.5);
    await touch("touchEnd");
    const after = (await box.boundingBox())!;
    expect(after.width).toBeLessThan(before.width - 30);
    expect(after.width / after.height).toBeCloseTo(before.width / before.height, 1);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);

    await makeButton(page).tap();
    await expect(page.getByRole("heading", { name: /^Ready\./ })).toBeInViewport();
    await fits(page);
    await download(page);
    await page.getByRole("button", { name: "Next: Signature" }).tap();
    await expect(page.getByRole("heading", { name: "Signature: add your picture" })).toBeInViewport();
    await fits(page);
  });

  test("keeps its place when a large photo opens", async ({ page }) => {
    await open(page, "mpsc"); // the shortest page, where a jump is easiest to see
    await page.evaluate(() => {
      const seen = window as unknown as { widest: number };
      seen.widest = 0;
      const look = () => {
        seen.widest = Math.max(seen.widest, innerWidth);
        requestAnimationFrame(look);
      };
      look();
    });
    await gallery(page).setInputFiles(await asFile(portrait([70, 120, 190])));
    await expect(makeButton(page)).toBeEnabled();
    await page.waitForTimeout(300);
    await expect(page.getByRole("heading", { name: "Select the part to use" })).toBeInViewport();
    const tool = (await page.locator(".maker").boundingBox())!;
    expect(tool.y).toBeGreaterThanOrEqual(0);
    expect(tool.y).toBeLessThan(40);
    expect(await page.evaluate(() => (window as unknown as { widest: number }).widest)).toBe(320);
  });

  test("does not show the camera button on a computer", async ({ browser, baseURL }) => {
    const page = await (await browser.newContext({ baseURL: baseURL!, hasTouch: false, isMobile: false })).newPage();
    await open(page, "sebi");
    await expect(page.getByText("Choose a picture", { exact: true })).toBeVisible();
    await expect(page.getByText("Take a picture", { exact: true })).toBeHidden();
  });
});
