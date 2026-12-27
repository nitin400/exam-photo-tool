import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { outputFile, readExams, renderSpecSources } from "../scripts/spec-sources.ts";
import { examRules, type ExamRules } from "../src/data/schema.ts";

// readExams() already fails if any rule file breaks the format in schema.ts.
const exams = readExams();
const byId = (id: string): ExamRules => {
  const exam = exams.find((entry) => entry.id === id);
  if (!exam) throw new Error(`No rule file for "${id}"`);
  return exam;
};

describe("exam rule files", () => {
  it("cover every exam planned for version 1", () => {
    expect(exams.map(({ id }) => id)).toEqual(["ibps", "mpsc", "nabard", "rbi", "sbi", "sebi", "ssc", "upsc"]);
  });

  // Typed in by hand from the official documents, separately from the rule files.
  // If this fails, someone changed a number: check the official source first.
  it("contain the official KB limits", () => {
    const limits = Object.fromEntries(
      exams.map(({ id, uploads }) => [
        id,
        Object.fromEntries(uploads.map(({ type, official }) => [type, [official.kb.min, official.kb.max]])),
      ]),
    );
    const ibpsPortal = { photo: [20, 50], signature: [10, 20], thumb: [20, 50], declaration: [50, 100] };
    expect(limits).toEqual({
      ibps: ibpsPortal,
      nabard: ibpsPortal,
      rbi: ibpsPortal,
      sbi: ibpsPortal,
      sebi: ibpsPortal,
      ssc: { signature: [10, 20] },
      upsc: { photo: [20, 200], signature: [20, 100] },
      mpsc: { photo: [null, 50], signature: [null, 50] },
    });
  });

  it("use only official websites as sources", () => {
    const official = /(^|\.)(gov\.in|nic\.in|ibps\.in|nabard\.org|sbi\.bank\.in)$/;
    for (const { id, sources } of exams) {
      for (const { url } of sources) expect(new URL(url).hostname, `${id}: ${url}`).toMatch(official);
    }
  });

  it("back every file with at least one document we read in full", () => {
    for (const { id, sources, uploads } of exams) {
      const read = new Set(sources.filter(({ readFrom }) => readFrom === "document").map((source) => source.id));
      for (const { type, sourceIds } of uploads) {
        expect(sourceIds.some((sourceId) => read.has(sourceId)), `${id} ${type}`).toBe(true);
      }
    }
  });

  it("have no dates in the future", () => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    for (const { id, lastChecked } of exams) expect(lastChecked <= today, `${id}: ${lastChecked}`).toBe(true);
  });

  it("do not offer a photo upload for SSC", () => {
    expect(byId("ssc").uploads.map(({ type }) => type)).toEqual(["signature"]);
  });

  it("match docs/SPEC-SOURCES.md (run: npm run sources)", () => {
    expect(readFileSync(outputFile, "utf8")).toBe(renderSpecSources(exams));
  });
});

describe("the rule format rejects mistakes", () => {
  const broken = (id: string, change: (exam: ExamRules) => void) => {
    const exam = structuredClone(byId(id));
    change(exam);
    return examRules.safeParse(exam);
  };

  it.each<[string, string, (exam: ExamRules) => void, string]>([
    ["a file above the official KB", "mpsc", (e) => { e.uploads[0]!.output.kb.max = 150; }, "above the official maximum"],
    ["a file below the official KB", "sebi", (e) => { e.uploads[1]!.output.kb.min = 5; }, "below the official minimum"],
    ["wrong pixels", "sebi", (e) => { e.uploads[0]!.output.pixels.width = 350; }, "differ from the official pixels"],
    ["pixels outside a range", "upsc", (e) => { e.uploads[1]!.output.pixels.width = 600; }, "outside the official range"],
    ["the old 4 cm SSC width", "ssc", (e) => { e.uploads[0]!.output.pixels.width = 472; }, "do not match the official centimetres"],
    ["a long MPSC file name", "mpsc", (e) => { e.uploads[1]!.output.fileName = "signature.jpg"; }, "File name is too long"],
    ["an unexplained choice", "mpsc", (e) => { delete e.uploads[0]!.output.ourChoice; }, "Explain our pixel choice"],
    ["a missing source", "ssc", (e) => { e.uploads[0]!.sourceIds = ["nowhere"]; }, "Unknown source"],
    ["a rule with no text", "ssc", (e) => { e.uploads[0]!.official.rules = ["made-up"]; }, "rule has no text in en.json"],
    ["a note with no text", "ssc", (e) => { e.notes = ["made-up"]; }, "note has no text in en.json"],
  ])("%s", (_name, id, change, message) => {
    const result = broken(id, change);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message).join("; ")).toContain(message);
  });
});
