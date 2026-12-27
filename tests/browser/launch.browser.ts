import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test as base, type Page } from "@playwright/test";
import { readJpeg } from "../../src/engine/jpeg";
import { portrait, signaturePaper } from "../engine/samples";
import { asFile } from "./pictures";

// Tests the promises we make on the privacy page.

// A second, real website that writes down everything that reaches it.
const test = base.extend<{ elsewhere: { url: string; reached: string[] } }>({
  elsewhere: async ({}, use) => {
    const reached: string[] = [];
    const server = createServer((request, response) => {
      reached.push(request.url!);
      response.writeHead(200, { "access-control-allow-origin": "*", "content-type": "text/javascript" }).end();
    });
    await new Promise<void>((done) => server.listen(0, "localhost", done));
    await use({ url: `http://localhost:${(server.address() as AddressInfo).port}/`, reached });
    server.closeAllConnections();
    server.close();
  },
});

async function openSsc(page: Page) {
  await page.goto("/exams/ssc/");
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
}

async function makeSignature(page: Page) {
  await page.locator("input[type=file]").first().setInputFiles(await asFile(signaturePaper({ phonePhoto: true })));
  await page.getByRole("button", { name: "Make my file" }).click();
  await expect(page.getByRole("heading", { name: "Ready. All checks passed" })).toBeVisible();
  const started = page.waitForEvent("download");
  await page.getByRole("link", { name: /^Download/ }).click();
  return new Uint8Array(readFileSync(await (await started).path()));
}

test("the tool works in airplane mode, also after switching to another file", async ({ page, context }) => {
  await page.goto("/exams/upsc/");
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  await page.waitForTimeout(3000); // "wait a few seconds", as the privacy page says
  await context.setOffline(true);
  // The face check and the new background need the two models, also offline.
  const photo = portrait([150, 60, 50], { width: 1200, height: 1600 });
  await page.locator("input[type=file]").first().setInputFiles(await asFile(photo));
  await expect(page.getByText("We framed your face.")).toBeVisible();
  await page.getByRole("button", { name: "Make my file" }).click();
  await page.getByRole("radio", { name: /^Change it to plain white/ }).check();
  await expect(page.getByText("Background changed by this tool")).toBeVisible();
  await page.getByRole("radio", { name: /^Signature/ }).check();
  await page.locator("input[type=file]").first().setInputFiles(await asFile(signaturePaper({ phonePhoto: true })));
  await page.getByRole("button", { name: "Make my file" }).click();
  await expect(page.getByRole("link", { name: "Download signature.jpg" })).toBeVisible();
});

test("the browser blocks every way of sending data to another website", async ({ page, elsewhere }) => {
  await openSsc(page);
  const blocked = await page.evaluate(async (url) => {
    const reports: string[] = [];
    document.addEventListener("securitypolicyviolation", ({ effectiveDirective, blockedURI }) => {
      if (blockedURI.startsWith(new URL(url).origin)) reports.push(effectiveDirective);
    });
    const add = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, settings: Partial<HTMLElementTagNameMap[Tag]>) =>
      document.body.appendChild(Object.assign(document.createElement(tag), settings));

    void fetch(url + "fetch", { mode: "no-cors" }).catch(() => {});
    navigator.sendBeacon(url + "beacon", "x");
    add("img", { src: url + "img" });
    add("script", { src: url + "script" });
    add("iframe", { src: url + "iframe" });
    add("link", { rel: "stylesheet", href: url + "link" });
    add("form", { action: url + "form", target: "_blank" }).submit();
    await new Promise((done) => setTimeout(done, 1500));
    return [...new Set(reports)].sort();
  }, elsewhere.url);
  expect(elsewhere.reached).toEqual([]);
  expect(blocked).toEqual(["connect-src", "form-action", "frame-src", "img-src", "script-src-elem", "style-src-elem"]);
});

test("the background worker cannot send data out either", async ({ page, elsewhere }) => {
  const running = page.waitForEvent("worker");
  await openSsc(page);
  const results = await (await running).evaluate(async (url) => {
    const outcome = (work: Promise<unknown>) => work.then(() => "sent", () => "blocked");
    return [await outcome(fetch(url + "fetch", { mode: "no-cors" })), await outcome(import(url + "import"))];
  }, elsewhere.url);
  expect(elsewhere.reached).toEqual([]);
  expect(results).toEqual(["blocked", "blocked"]);
});

test("nothing breaks the security rules, and nothing is saved in the browser", async ({ page, context }) => {
  const complaints: string[] = [];
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && complaints.push(message.text()));
  page.on("pageerror", (error) => complaints.push(String(error)));
  for (const path of ["/", "/hi/", "/mr/exams/upsc/", "/custom/", "/privacy/", "/credits/", "/exams/ssc/"]) {
    await page.goto(path);
    if (path.includes("upsc")) await page.waitForTimeout(1500); // the models load too
  }
  await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
  const file = await makeSignature(page);
  expect(complaints).toEqual([]);

  expect(await context.cookies()).toEqual([]);
  const saved = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    databases: (await indexedDB.databases()).length,
    caches: (await caches.keys()).length,
  }));
  expect(saved).toEqual({ local: 0, session: 0, databases: 0, caches: 0 });

  // No Exif block, where phones store the place and the time.
  expect(readJpeg(file)).not.toBeNull();
  expect(Buffer.from(file).includes("Exif")).toBe(false);
});

test("Cloudflare sends the security rules, and a helpful page for wrong addresses", async ({ page, request }) => {
  const { headers, status } = await request.get("/exams/ssc/").then((r) => ({ headers: r.headers(), status: r.status() }));
  expect(status).toBe(200);
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(headers["strict-transport-security"]).toBe("max-age=31536000");

  const missing = await page.goto("/exams/nothing/");
  expect(missing!.status()).toBe(404);
  await page.getByRole("link", { name: "See all exams" }).click();
  await expect(page.getByRole("heading", { name: "Choose your exam" })).toBeVisible();
});

// Just after publishing, Cloudflare can answer "not found" for a new file. It sends
// that with the same rules as the file itself, so browsers must not keep it for long.
test("a missing tool file does not stay missing for long", async ({ page, request }) => {
  const loaded: string[] = [];
  page.on("response", (response) => loaded.push(response.url()));
  await openSsc(page);
  const files = loaded.filter((url) => url.includes("/_astro/"));
  expect(files.length).toBeGreaterThan(3);
  for (const url of [...files, "/_astro/not-there.js"]) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(url.includes("not-there") ? 404 : 200);
    const seconds = Number(/max-age=(\d+)/.exec(response.headers()["cache-control"]!)![1]);
    expect(seconds, url).toBeGreaterThanOrEqual(600); // long enough for airplane mode
    expect(seconds, url).toBeLessThanOrEqual(3600);
    expect(response.headers()["cache-control"], url).not.toContain("immutable");
  }
});
