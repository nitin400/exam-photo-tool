import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { portrait } from "../engine/samples";
import { asFile } from "./pictures";

const button = (page: Page) => page.getByRole("button", { name: "Night mode" });
const mode = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
const saved = (page: Page) => page.evaluate(() => ({ ...localStorage }));

test("follows the device until the user presses the button", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect(await mode(page)).toBe("night");
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => mode(page)).toBe("day");
  expect(await saved(page)).toEqual({});
});

test("remembers the choice on every page, and saves nothing else", async ({ page }) => {
  // Notes the mode at the moment the page gets its first content.
  await page.addInitScript(() => {
    new MutationObserver((_changes, observer) => {
      if (!document.body) return;
      (window as unknown as { first: string }).first = document.documentElement.dataset.theme ?? "none";
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await button(page).click();
  expect(await mode(page)).toBe("night");
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  expect(await saved(page)).toEqual({ theme: "night" });

  await page.getByRole("link", { name: /^UPSC/ }).click();
  await expect(page.getByRole("heading", { name: "UPSC photo" })).toBeVisible();
  await page.getByRole("link", { name: "हिन्दी" }).click();
  await expect(page).toHaveURL(/\/hi\/exams\/upsc\/$/);
  // Dark from the start, so there is no white flash.
  expect(await page.evaluate(() => (window as unknown as { first: string }).first)).toBe("night");

  await page.getByRole("button", { name: "नाइट मोड" }).click();
  expect(await mode(page)).toBe("day");
  expect(await saved(page)).toEqual({}); // the same as the device, so nothing to remember

  // The back button shows older pages again. They must not bring the night back.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "UPSC photo" })).toBeVisible();
  await expect.poll(() => mode(page)).toBe("day");
});

// How well the text can be read: 4.5 is the usual minimum for normal text.
const hardToRead = (page: Page) =>
  page.evaluate(() => {
    const parse = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number);
    const light = (colour: number[]) => {
      const [r, g, b] = colour.slice(0, 3).map((value) => {
        const share = value / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const behind = (element: Element | null): number[] => {
      if (!element) return [255, 255, 255];
      const colour = parse(getComputedStyle(element).backgroundColor);
      return colour.length === 3 ? colour : behind(element.parentElement);
    };
    return [...document.querySelectorAll("body *")]
      .filter((element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()))
      .filter((element) => element.getClientRects().length > 0 && !element.closest("script, style, :disabled"))
      .map((element) => {
        const [a, b] = [light(parse(getComputedStyle(element).color)), light(behind(element))];
        const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        return { text: element.textContent!.trim().slice(0, 40), contrast: Math.round(contrast * 10) / 10 };
      })
      .filter(({ contrast }) => contrast < 4.5);
  });

for (const colorScheme of ["light", "dark"] as const) {
  test(`all text is easy to read (${colorScheme}), and the photo is not changed`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ["/", "/custom/", "/privacy/", "/credits/", "/hi/exams/ssc/", "/missing/"]) {
      await page.goto(path);
      expect(await hardToRead(page), path).toEqual([]);
    }
    await page.goto("/exams/nabard/");
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    expect(await hardToRead(page)).toEqual([]);
    const input = page.locator("input[type=file]").first();
    await input.setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
    await expect(page.getByText("We cannot open this file.")).toBeVisible();
    expect(await hardToRead(page), "error").toEqual([]);

    await input.setInputFiles(await asFile(portrait([150, 60, 50], { width: 1200, height: 1600 })));
    const make = page.getByRole("button", { name: "Make my file" });
    await expect(make).toBeEnabled();
    expect(await hardToRead(page), "crop").toEqual([]);
    await make.click();
    await expect(page.getByText("Which background?")).toBeVisible();
    const started = page.waitForEvent("download");
    await page.getByRole("link", { name: /^Download/ }).click();
    const file = readFileSync(await (await started).path()).toString("base64");
    await expect(page.getByRole("button", { name: /^Next/ })).toBeVisible();
    expect(await hardToRead(page), "result").toEqual([]);

    // The finished file must not depend on the mode.
    files.push(file);
    expect(new Set(files).size).toBe(1);
  });
}
const files: string[] = [];
test.describe.configure({ mode: "default" }); // one after the other, to compare both files
