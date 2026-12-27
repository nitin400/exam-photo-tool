import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readExams } from "../scripts/spec-sources.ts";
import en from "../src/i18n/en.json";
import hi from "../src/i18n/hi.json";
import mr from "../src/i18n/mr.json";

// Checks the finished files in dist/, so run "npm run build" first.
const dist = join(import.meta.dirname, "..", "dist");

function builtFiles(extensions: string[]): string[] {
  return readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((file) => extensions.some((extension) => file.endsWith(extension)))
    .map((file) => join(dist, file));
}

const LANGUAGES = [
  { code: "en", folder: "", texts: en },
  { code: "hi", folder: "hi", texts: hi },
  { code: "mr", folder: "mr", texts: mr },
];
const exams = readExams();
const paths = ["", "custom", "privacy", "credits", ...exams.map(({ id }) => `exams/${id}`)];
const address = (...parts: string[]) => ["", ...parts.filter(Boolean), ""].join("/");
const open = (folder: string, path: string) => readFileSync(join(dist, folder, path, "index.html"), "utf8");

describe.each(LANGUAGES)("built website in $code", ({ code, folder, texts }) => {
  it("has every page, in the right language", () => {
    expect(exams).toHaveLength(8);
    for (const path of paths) {
      const page = open(folder, path);
      expect(page, path).toContain(`<html lang="${code}"`);
      expect(page, path).toContain(texts["site.notOfficial"]);
      // The language links lead to the same page.
      for (const other of LANGUAGES) {
        expect(page, path).toContain(`href="${address(other.folder, path)}"`);
      }
    }
  });

  it("shows every official source and our promise on the exam pages", () => {
    for (const exam of exams) {
      const page = open(folder, `exams/${exam.id}`);
      for (const { title } of exam.sources) expect(page).toContain(title);
      expect(page).toContain(texts["exam.privacy"]);
    }
  });

  it("has no text left in another language", () => {
    for (const other of LANGUAGES.filter((language) => language.code !== code)) {
      const foreign = Object.values(other.texts).filter(
        (text) => text.length > 12 && !text.includes("{") && !(Object.values(texts) as string[]).includes(text),
      );
      for (const path of paths) {
        const page = open(folder, path);
        expect(foreign.filter((text) => page.includes(text)), `${path} has ${other.code}`).toEqual([]);
      }
    }
  });

  it("links only to pages in the same language", () => {
    for (const path of paths) {
      const body = open(folder, path).replace(/<nav\b[\s\S]*?<\/nav>/, ""); // without the language links
      const links = [...body.matchAll(/<a\b[^>]*href="(\/[^"]*)"/g)].map(([, link]) => link!);
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) expect(/^\/(hi|mr)\//.exec(link)?.[1] ?? "en", `${path}: ${link}`).toBe(code);
    }
  });
});

// Google and WhatsApp read these parts, not the visitor.
describe("search engines", () => {
  const SITE = "https://exam-photo-tool.examsphotosresize.workers.dev";
  const all = LANGUAGES.flatMap(({ code, folder }) => paths.map((path) => ({ code, folder, path, page: open(folder, path) })));
  const find = (page: string, pattern: RegExp) => pattern.exec(page)?.[1];

  it.each(LANGUAGES)("get a title and a description of its own for every page in $code", ({ code }) => {
    const pages = all.filter((entry) => entry.code === code);
    const titles = pages.map(({ page }) => find(page, /<title>([^<]+)<\/title>/)!);
    const descriptions = pages.map(({ page }) => find(page, /<meta name="description" content="([^"]+)"/)!);
    expect(new Set(titles).size).toBe(paths.length);
    expect(new Set(descriptions).size).toBe(paths.length);
    for (const text of [...titles, ...descriptions]) expect(text).not.toMatch(/undefined|\{\w+\}/);
  });

  it("find the real sizes of each exam in its description", () => {
    for (const { id, uploads } of exams) {
      const description = find(open("", `exams/${id}`), /<meta name="description" content="([^"]+)"/);
      for (const { output, official } of uploads) {
        expect(description).toContain(`${output.pixels.width} × ${output.pixels.height} pixels`);
        expect(description).toContain(`${official.kb.max} KB`);
      }
    }
  });

  it("know the address of every page, also in the other languages", () => {
    for (const { folder, path, page } of all) {
      expect(find(page, /<link rel="canonical" href="([^"]+)"/)).toBe(SITE + address(folder, path));
      for (const other of LANGUAGES) {
        expect(page).toContain(`<link rel="alternate" hreflang="${other.code}" href="${SITE}${address(other.folder, path)}"`);
      }
      expect(page).not.toContain("noindex");
    }
  });

  it("get a list of exactly these pages", () => {
    const list = readFileSync(join(dist, "sitemap.xml"), "utf8");
    const listed = [...list.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
    expect(listed.sort()).toEqual(all.map(({ folder, path }) => SITE + address(folder, path)).sort());
    expect(readFileSync(join(dist, "robots.txt"), "utf8")).toBe(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  });

  it("do not list the page for wrong addresses", () => {
    expect(readFileSync(join(dist, "404.html"), "utf8")).toContain('<meta name="robots" content="noindex"');
  });

  it("see on every page that the website is ours", () => {
    const tag = '<meta name="google-site-verification" content="fnc7XbRQJuYyL2kMDpXrpULHK_nmpprd1OlSGAlKdfE"';
    for (const { page } of all) expect(page.split("</head>")[0]).toContain(tag);
  });

  it("get a picture for shared links", () => {
    expect(open("", "")).toContain(`<meta property="og:image" content="${SITE}/share.png"`);
    const picture = readFileSync(join(dist, "share.png"));
    expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual([1200, 630]);
  });
});

describe("built website", () => {
  // The pictures on the cards are ours. Real logos would make this look official.
  it("has a picture for every exam, and no foreign logo", () => {
    const home = open("", "");
    for (const { id } of exams) expect(home).toMatch(new RegExp(`class="badge ${id}[" ]`));
    expect(home).not.toContain("<img");
  });

  it("has one page for wrong addresses, in every language", () => {
    const page = readFileSync(join(dist, "404.html"), "utf8");
    for (const { texts } of LANGUAGES) expect(page).toContain(texts["missing.title"]);
  });

  // The two models are data, but they must come from us and not from Google.
  it("brings its own models, with their licence", () => {
    expect(builtFiles([".tflite"]).map((file) => /_astro.(face|person)\b/.exec(file)?.[1]).sort()).toEqual(["face", "person"]);
    expect(open("", "credits")).toContain("MediaPipe");
    expect(open("", "credits")).toContain("Apache License");
  });

  it("does not send the texts of all languages to the browser", () => {
    for (const file of builtFiles([".js"])) expect(readFileSync(file, "utf8"), file).not.toMatch(/[\u0900-\u097f]/);
  });

  it("credits every library we depend on", () => {
    const { dependencies } = JSON.parse(readFileSync(join(dist, "..", "package.json"), "utf8"));
    const credits = readFileSync(join(dist, "credits", "index.html"), "utf8");
    for (const name of Object.keys(dependencies)) expect(credits).toContain(name);
    expect(credits).toContain("This software is based in part on the work of the Independent JPEG Group.");
  });

  it("gives every page strict security rules", () => {
    for (const page of builtFiles([".html"])) {
      const rules = /http-equiv="content-security-policy" content="([^"]+)"/i.exec(readFileSync(page, "utf8"))?.[1];
      expect(rules, page).toContain("default-src 'none'");
      expect(rules, page).toContain("connect-src 'self'");
      expect(rules, page).not.toContain("unsafe");
    }
  });

  // Our privacy promise: opening a page must not contact any other website.
  it("loads nothing from other websites", () => {
    const loadsFromElsewhere =
      /<(?:script|img|iframe|source|video|audio)\b[^>]*\bsrc=["']?(?:https?:)?\/\/|<link\b(?![^>]*\brel="(?:canonical|alternate)")[^>]*\bhref=["']?(?:https?:)?\/\/|(?:url\(|@import\s)\s*["']?(?:https?:)?\/\//i;
    for (const file of builtFiles([".html", ".css"])) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(loadsFromElsewhere);
    }
  });
});
