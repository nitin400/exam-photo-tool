import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import hi from "../../src/i18n/hi.json" with { type: "json" };
import { readJpeg } from "../../src/engine/jpeg";
import type { Pixels } from "../../src/engine/pixels";
import { portrait, signaturePaper } from "../engine/samples";
import { asFile } from "./pictures";

// The page where the user types the KB and the shape.

const gallery = (page: Page) => page.locator("input[type=file]").first();
const make = (page: Page) => page.getByRole("button", { name: "Make my file" });
const person = () => portrait([150, 60, 50], { width: 1200, height: 1600 });

async function open(page: Page, path = "/custom/") {
  await page.goto(path);
  await expect(page.locator(".tool:not([inert])")).toBeVisible();
}

async function add(page: Page, picture: Pixels) {
  await gallery(page).setInputFiles(await asFile(picture));
  await make(page).click();
  await expect(page.getByRole("link", { name: /^Download/ })).toBeVisible();
}

async function download(page: Page) {
  const started = page.waitForEvent("download");
  await page.getByRole("link", { name: /^Download/ }).click();
  const file = await started;
  const bytes = new Uint8Array(readFileSync(await file.path()));
  const { width, height } = readJpeg(bytes)!;
  return { name: file.suggestedFilename(), kb: bytes.length / 1000, width, height };
}

test("makes a photo with the KB and ratio from the user, and follows new numbers", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /^Custom size/ }).click();
  await expect(page).toHaveURL(/\/custom\/$/);
  await expect(page.locator(".tool:not([inert])")).toBeVisible();
  await page.getByLabel("Smallest (optional)").fill("30");
  await page.getByLabel("Largest").fill("40");
  await page.getByRole("button", { name: "3 : 4" }).click();
  await add(page, person());
  const first = await download(page);
  expect(first.name).toBe("photo.jpg");
  expect(first.width / first.height).toBeCloseTo(0.75, 1);
  expect(first.kb).toBeGreaterThanOrEqual(30 * 1.024);
  expect(first.kb).toBeLessThanOrEqual(40);
  // No rules are known here, so nothing is judged except the file itself.
  await expect(page.getByText("Which background?")).toHaveCount(0);
  await expect(page.getByText("All official rules")).toHaveCount(0);

  // Only the KB change: the same picture is made again, and typing goes on.
  await page.getByLabel("Largest").fill("90");
  await page.getByLabel("Smallest (optional)").fill("80");
  await expect(page.getByText("(allowed: 80 to 90 KB)")).toBeVisible();
  await expect(page.locator(".maker")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByLabel("Smallest (optional)")).toBeFocused();
  const second = await download(page);
  expect(second.kb).toBeGreaterThanOrEqual(80 * 1.024);
  expect(second.kb).toBeLessThanOrEqual(90);

  // Another shape needs another frame, but not another picture.
  await page.getByRole("button", { name: "1 : 1" }).click();
  await expect(page.getByRole("heading", { name: "Select the part to use" })).toBeVisible();
  await expect(make(page)).toBeEnabled();
  const frame = (await page.locator(".cropper-crop-box").boundingBox())!;
  expect(frame.width / frame.height).toBeCloseTo(1, 1);
  await make(page).click();
  const third = await download(page);
  expect(third.width).toBe(third.height);
});

test("makes exact pixels and centimetres, also for a signature", async ({ page }) => {
  await open(page);
  await page.getByRole("radio", { name: "Pixels" }).check();
  await page.getByLabel("Width", { exact: true }).fill("240");
  await page.getByLabel("Height", { exact: true }).fill("320");
  await add(page, person());
  expect(await download(page)).toMatchObject({ width: 240, height: 320 });

  await page.getByRole("radio", { name: "Signature" }).check();
  await page.getByRole("radio", { name: "cm" }).check();
  await page.getByLabel("Width", { exact: true }).fill("6");
  await page.getByLabel("Height", { exact: true }).fill("2");
  await add(page, signaturePaper({ phonePhoto: true }));
  const file = await download(page);
  expect(file).toMatchObject({ name: "signature.jpg", width: 709, height: 236 });
  expect(file.kb).toBeLessThanOrEqual(20);
});

test("explains numbers that cannot work, and keeps the picture", async ({ page }) => {
  await open(page);
  await add(page, person());
  await page.getByLabel("Largest").fill("");
  await expect(page.getByText("Type the largest KB, from 5 to 5000.")).toBeVisible();
  await expect(page.locator(".maker")).toBeHidden();
  await page.getByLabel("Largest").fill("20");
  await expect(page.getByText("The smallest KB must be clearly below the largest.")).toBeVisible();
  await page.getByLabel("Largest").fill("60");
  await expect(page.getByText("(allowed: 20 to 60 KB)")).toBeVisible();

  // Far too many pixels for so few KB.
  await page.getByLabel("Smallest (optional)").fill("");
  await page.getByLabel("Largest").fill("5");
  await page.getByRole("radio", { name: "Pixels" }).check();
  await page.getByLabel("Width", { exact: true }).fill("1500");
  await page.getByLabel("Height", { exact: true }).fill("1500");
  await expect(page.getByRole("heading", { name: "Select the part to use" })).toBeVisible();
  await make(page).click();
  await expect(page.getByText("Too many pixels for this KB.")).toBeVisible();
  await expect(page.getByRole("link", { name: /^Download/ })).toHaveCount(0);
});

// Without this, a field could show 40 while the tool still works with 50.
test("waits for its code on a slow connection, so no number gets lost", async ({ page }) => {
  let codeArrives = () => {};
  const arrived = new Promise<void>((resolve) => (codeArrives = resolve));
  await page.route(/(Custom|File)Tool.*\.js/, async (route) => {
    await arrived;
    await route.continue();
  });
  for (const path of ["/custom/", "/exams/sebi/"]) {
    await page.goto(path, { waitUntil: "commit" });
    await expect(page.locator(".tool[inert]"), path).toBeVisible();
    await page.getByText("Signature", { exact: true }).first().click({ force: true });
    await expect(page.locator("input[name=type]").first(), path).toBeChecked();
  }
  codeArrives();
  await expect(page.locator(".tool:not([inert])")).toBeVisible();
  await page.getByRole("radio", { name: /Signature/ }).check();
  await expect(page.getByRole("heading", { name: "Signature: add your picture" })).toBeVisible();
});

test("speaks Hindi", async ({ page }) => {
  await open(page, "/hi/custom/");
  await page.getByLabel(hi["custom.max"]).fill("");
  await expect(page.getByText(hi["custom.badKb"])).toBeVisible();
  const english = (await page.locator(".tool").innerText())
    .split("\n")
    .filter((line) => /[a-z]{3}/i.test(line) && !/[\u0900-\u097f]/.test(line));
  expect(english).toEqual([]);
});

test("a link to a folded part opens it", async ({ page }) => {
  await open(page, "/exams/sebi/");
  await expect(page.locator("#sources a").first()).toBeHidden();
  await page.getByRole("link", { name: /Rules checked on/ }).click();
  await expect(page.locator("#sources a").first()).toBeVisible();
});

test("movement ends by itself, and is off for people who do not want it", async ({ page }) => {
  const moving = () =>
    page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === "running").length);
  await page.goto("/");
  expect(await moving()).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/custom/", "/exams/ssc/"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.getAnimations().length), path).toBe(0);
  }
});
