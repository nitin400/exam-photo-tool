import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  compare,
  fingerprint,
  NOTICE_PAGES,
  readLinks,
  readSscNotices,
  remember,
  renderReport,
  type Memory,
  type Now,
} from "../scripts/rule-alerts.ts";
import { readExams } from "../scripts/spec-sources.ts";

const exams = readExams().filter(({ id }) => ["sebi", "ssc"].includes(id));
const urls = exams.flatMap(({ sources }) => sources.map(({ url }) => url));
const bytes = (text: string) => new TextEncoder().encode(text);
const TODAY = "2026-12-28";

const seen = (text: string, on = "2026-12-26") => ({ ...fingerprint(bytes(`%PDF ${text}`)), on });
const memory = (): Memory => ({
  documents: Object.fromEntries(urls.map((url) => [url, seen("old")])),
  notices: Object.fromEntries(NOTICE_PAGES.map(({ name }) => [name, ["Old notice"]])),
});
const now = (): Now => ({
  documents: Object.fromEntries(urls.map((url) => [url, seen("old", TODAY)])),
  notices: Object.fromEntries(NOTICE_PAGES.map(({ name }) => [name, [{ title: "Old notice", link: "/old" }]])),
});
const check = (change: (now: Now, memory: Memory) => void, today = TODAY) => {
  const [current, known] = [now(), memory()];
  change(current, known);
  return compare(exams, known, current, today);
};

describe("rule alerts", () => {
  it("are quiet when nothing changed", () => {
    const report = check(() => {});
    expect(report).toEqual({ look: [], unopened: [], unchanged: urls.length });
    expect(renderReport(report, TODAY)).toContain("There is nothing new.");
  });

  it("report a changed document, with the rule file to compare", () => {
    const { look, unchanged } = check((current) => (current.documents[urls[0]!] = seen("new", TODAY)));
    expect(look).toHaveLength(1);
    expect(look[0]).toMatch(/has changed since 2026-12-26[\s\S]*src\/data\/exams\/sebi\.json/);
    expect(unchanged).toBe(urls.length - 1);
  });

  it("report a new notice once, with its full address", () => {
    const { look } = check((current) => {
      const notice = { title: "CRP PO XVII", link: "/crp-po-17.pdf" };
      (current.notices[NOTICE_PAGES[2]!.name] as unknown[]).push(notice, notice);
    });
    expect(look).toEqual([expect.stringMatching(/^New notice, IBPS.*: CRP PO XVII\n {2}https:\/\/www\.ibps\.in\/crp-po-17\.pdf$/)]);
  });

  it("remind us of planned checks and of rules nobody has checked for long", () => {
    expect(check(() => {}, "2027-01-28").look).toEqual([]);
    expect(check(() => {}, "2027-01-29").look).toEqual([expect.stringContaining("SEBI: planned check of 2027-01-29")]);
    expect(check(() => {}, "2027-04-01").look.filter((line) => line.includes("nobody has checked"))).toHaveLength(2);
  });

  // A silent failure would look like "nothing changed".
  it("never hide a website that did not answer", () => {
    const { look, unopened, unchanged } = check((current) => {
      current.documents[urls[0]!] = new Error("The website did not answer");
      current.documents[urls[1]!] = { ...fingerprint(bytes("<html>Please log in</html>")), on: TODAY };
      current.notices[NOTICE_PAGES[0]!.name] = new Error("The website answered with error 500");
      current.notices[NOTICE_PAGES[1]!.name] = [];
    });
    expect(look).toEqual([]);
    expect(unopened.join("\n")).toMatch(/did not answer[\s\S]*web page instead of the document[\s\S]*error 500[\s\S]*no notices/);
    expect(unopened).toHaveLength(4);
    expect(unchanged).toBe(urls.length - 2);
  });

  it("remember what they saw, but keep the old entry of a closed website", () => {
    const [current, known] = [now(), memory()];
    current.documents[urls[0]!] = new Error("The website did not answer");
    current.documents[urls[1]!] = seen("new", TODAY);
    current.notices[NOTICE_PAGES[0]!.name] = [{ title: "New notice", link: "/new" }];
    const saved = remember(known, current);
    expect(saved.documents[urls[0]!]).toEqual(seen("old"));
    expect(saved.documents[urls[1]!]).toEqual(seen("new", TODAY));
    expect(saved.notices[NOTICE_PAGES[0]!.name]).toEqual(["Old notice", "New notice"]);
  });

  it("compare the words of a web page, not its hidden codes", () => {
    const page = (code: string, words: string) => fingerprint(bytes(`<p>${words}</p><script>token="${code}"</script>`));
    expect(page("a", "20 KB")).toEqual(page("b", "20 KB"));
    expect(page("a", "20 KB")).not.toEqual(page("a", "50 KB"));
  });

  it("read notices from links and from SSC's list", () => {
    expect(readLinks('<a class="x" href="/a.pdf"><b>CRP</b> &amp; more</a><a href="#"> </a>')).toEqual([
      { title: "CRP & more", link: "/a.pdf" },
    ]);
    const data = [{ headline: "Notice of CGL 2027" }, { headline: "Result of MTS 2025" }];
    expect(readSscNotices(JSON.stringify({ data })).map(({ title }) => title)).toEqual(["Notice of CGL 2027"]);
  });

  it("know every document that our rules use", () => {
    const saved = JSON.parse(readFileSync(join(import.meta.dirname, "..", "scripts", "rule-alerts.json"), "utf8")) as Memory;
    // The NABARD website has never answered this program.
    const missing = readExams()
      .flatMap(({ sources }) => sources.map(({ url }) => url))
      .filter((url) => !saved.documents[url] && !url.includes("nabard.org"));
    expect(missing).toEqual([]);
  });
});
