// Tells us when an official document changes or a new notice appears, so that a
// person can compare it with our rules. It never changes a rule by itself.
//
//   npm run alerts             looks at every official document and notice page
//   npm run alerts -- --save   the same, and remembers what it saw. Use this
//                              after you have checked everything it reported.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExamRules } from "../src/data/schema.ts";
import en from "../src/i18n/en.json" with { type: "json" };
import { readExams } from "./spec-sources.ts";

const memoryFile = join(import.meta.dirname, "rule-alerts.json");

export interface Seen {
  fingerprint: string;
  pdf: boolean;
  on: string;
}
export interface Notice {
  title: string;
  link: string;
}
export interface Memory {
  documents: Record<string, Seen>;
  notices: Record<string, string[]>;
}
export interface Now {
  // An Error when the document or page could not be opened.
  documents: Record<string, Seen | Error>;
  notices: Record<string, Notice[] | Error>;
}
export interface Report {
  look: string[];
  unopened: string[];
  unchanged: number;
}

// New rules usually arrive as a new notice at a new address, so we also watch
// the pages where notices appear. RBI's own website asks for a human check, which
// a program must not get around. RBI's forms do appear on the IBPS page.
interface NoticePage {
  name: string;
  url: string;
  read: (body: string) => Notice[];
}
const linksWith = (wanted: RegExp) => (body: string) =>
  readLinks(body).filter(({ title, link }) => wanted.test(`${title} ${link}`));

export const NOTICE_PAGES: NoticePage[] = [
  {
    name: "SSC",
    url: "https://ssc.gov.in/api/general-website/portal/records?page=1&limit=50&contentType=notice-boards&key=createdAt&order=DESC&isAttachment=true&attributes=id,headline,examId,contentType,redirectUrl,startDate,endDate,language,createdAt&language=english",
    read: readSscNotices,
  },
  {
    name: "UPSC",
    url: "https://upsc.gov.in/examinations/active-exams",
    // Each exam has two links. The one we skip also shows dates that change.
    read: (body) =>
      linksWith(/\/active-examinations\/./)(body).filter(({ title }) => !title.startsWith("View Exam Details")),
  },
  {
    name: "IBPS (also SBI, RBI, SEBI and NABARD forms)",
    url: "https://www.ibps.in/",
    read: linksWith(/\b(CRP|SBI|RBI|SEBI|NABARD)\b/),
  },
  {
    name: "SEBI",
    url: "https://www.sebi.gov.in/sebiweb/about/AboutAction.do?doVacancies=yes",
    read: linksWith(/Grade.?A\b/i),
  },
];

const clean = (html: string) =>
  html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function readLinks(html: string): Notice[] {
  const links = [...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  return links.map(([, link, title]) => ({ title: clean(title!), link: link! })).filter(({ title }) => title !== "");
}

export function readSscNotices(body: string): Notice[] {
  const { data } = JSON.parse(body) as { data: { headline: string }[] };
  const about = /notice|notification|advertis|application|registration|photo|signature|corrigendum/i;
  return data
    .map(({ headline }) => ({ title: clean(headline), link: "https://ssc.gov.in/home/notice-board" }))
    .filter(({ title }) => about.test(title));
}

export function fingerprint(bytes: Uint8Array): Pick<Seen, "fingerprint" | "pdf"> {
  const pdf = Buffer.from(bytes.subarray(0, 1024)).includes("%PDF");
  // Web pages contain codes that change on every visit. We compare their words.
  const content = pdf ? bytes : clean(Buffer.from(bytes).toString("utf8"));
  return { pdf, fingerprint: createHash("sha256").update(content).digest("hex") };
}

const NOT_CHECKED_FOR_DAYS = 90;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

// Compares what we remember with what is there now.
export function compare(exams: ExamRules[], memory: Memory, now: Now, today: string): Report {
  const report: Report = { look: [], unopened: [], unchanged: 0 };
  const why = (error: Error) => `${error.message}. Please open it in your own browser.`;

  for (const exam of exams) {
    if (exam.recheck && exam.recheck.on <= today) {
      const reason = (en as Record<string, string>)[`recheck.${exam.recheck.why}`];
      report.look.push(`${exam.name}: planned check of ${exam.recheck.on}. ${reason}`);
    }
    if (daysBetween(exam.lastChecked, today) > NOT_CHECKED_FOR_DAYS) {
      report.look.push(`${exam.name}: nobody has checked these rules since ${exam.lastChecked}.`);
    }
    for (const { title, url } of exam.sources) {
      const before = memory.documents[url];
      const after = now.documents[url]!;
      const name = `${exam.name}: "${title}"`;
      if (after instanceof Error) report.unopened.push(`${name}\n  ${url}\n  ${why(after)}`);
      else if (!before) report.look.push(`${name} is new for this program.\n  ${url}`);
      else if (before.pdf && !after.pdf) {
        report.unopened.push(`${name}\n  ${url}\n  The website sent a web page instead of the document. Please open it in your own browser.`);
      } else if (before.fingerprint !== after.fingerprint) {
        report.look.push(`${name} has changed since ${before.on}.\n  ${url}\n  Compare it with src/data/exams/${exam.id}.json.`);
      } else report.unchanged++;
    }
  }

  for (const { name, url } of NOTICE_PAGES) {
    const notices = now.notices[name]!;
    if (notices instanceof Error) {
      report.unopened.push(`Notices of ${name}\n  ${url}\n  ${why(notices)}`);
      continue;
    }
    if (notices.length === 0) {
      report.unopened.push(`Notices of ${name}\n  ${url}\n  We found no notices. The page may have a new design.`);
      continue;
    }
    if (!memory.notices[name]) {
      report.look.push(`Notices of ${name}: first visit, with ${notices.length} notices.\n  ${url}`);
      continue;
    }
    const known = new Set(memory.notices[name]);
    for (const { title, link } of notices) {
      if (known.has(title)) continue;
      known.add(title); // some pages show the same notice twice
      report.look.push(`New notice, ${name}: ${title}\n  ${new URL(link, url).href}`);
    }
  }
  return report;
}

// What to remember. A document we could not open keeps its old entry.
export function remember(memory: Memory, now: Now): Memory {
  const opened = <T>(entries: Record<string, T | Error>) =>
    Object.entries(entries).filter((entry): entry is [string, T] => !(entry[1] instanceof Error));
  const titles = opened(now.notices).map(([name, notices]): [string, string[]] => {
    return [name, [...new Set([...(memory.notices[name] ?? []), ...notices.map(({ title }) => title)])]];
  });
  return {
    documents: { ...memory.documents, ...Object.fromEntries(opened(now.documents)) },
    notices: { ...memory.notices, ...Object.fromEntries(titles) },
  };
}

export function renderReport({ look, unopened, unchanged }: Report, today: string): string {
  const list = (title: string, entries: string[]) =>
    entries.length > 0 ? [`${title} (${entries.length})`, ...entries.map((entry) => `- ${entry}`), ""] : [];
  return [
    `Rule alerts, ${today}`,
    "",
    ...list("PLEASE LOOK AT THESE", look),
    ...list("COULD NOT OPEN", unopened),
    `${unchanged} official documents have not changed.`,
    look.length > 0
      ? "When you have checked everything, run: npm run alerts -- --save"
      : `There is nothing new${unopened.length > 0 ? " in the documents we could open" : ""}.`,
  ].join("\n");
}

async function download(url: string): Promise<Uint8Array> {
  let problem = "The website did not answer";
  // Some of these websites fail now and then, so we try twice.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const answer = await fetch(url, {
        signal: AbortSignal.timeout(45_000),
        headers: { "user-agent": "Mozilla/5.0 (compatible; exam-rule-check)" },
      });
      if (answer.ok) return new Uint8Array(await answer.arrayBuffer());
      problem = `The website answered with error ${answer.status}`;
    } catch {
      problem = "The website did not answer";
    }
  }
  throw new Error(problem);
}

async function lookNow(exams: ExamRules[], today: string): Promise<Now> {
  const now: Now = { documents: {}, notices: {} };
  const orError = <T>(work: Promise<T>) => work.catch((error: unknown) => error as Error);
  const jobs = [
    ...exams.flatMap(({ sources }) => sources).map(({ url }) => ({
      host: new URL(url).hostname,
      run: async () => {
        now.documents[url] = await orError(download(url).then((bytes) => ({ ...fingerprint(bytes), on: today })));
      },
    })),
    ...NOTICE_PAGES.map(({ name, url, read }) => ({
      host: new URL(url).hostname,
      run: async () => {
        now.notices[name] = await orError(download(url).then((bytes) => read(Buffer.from(bytes).toString("utf8"))));
      },
    })),
  ];
  // At most three downloads at a time from the same website.
  await Promise.all(
    Object.values(Object.groupBy(jobs, ({ host }) => host)).flatMap((queue) =>
      Array.from({ length: 3 }, async () => {
        for (let job = queue!.shift(); job; job = queue!.shift()) await job.run();
      }),
    ),
  );
  return now;
}

if (import.meta.main) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const empty: Memory = { documents: {}, notices: {} };
  const memory = existsSync(memoryFile) ? (JSON.parse(readFileSync(memoryFile, "utf8")) as Memory) : empty;
  const exams = readExams();
  console.log("Opening the official documents. This takes up to two minutes.\n");
  const now = await lookNow(exams, today);
  console.log(renderReport(compare(exams, memory, now, today), today));
  if (process.argv.includes("--save")) {
    writeFileSync(memoryFile, `${JSON.stringify(remember(memory, now), null, 2)}\n`);
    console.log("\nSaved. The next run compares with what is there today.");
  }
}
