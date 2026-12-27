// Writes docs/SPEC-SOURCES.md from the rule files, so people can read every
// rule in one place. Run it with "npm run sources" after changing a rule.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { examRules, type ExamRules } from "../src/data/schema.ts";
import en from "../src/i18n/en.json" with { type: "json" };

const root = join(import.meta.dirname, "..");
const examsFolder = join(root, "src", "data", "exams");
export const outputFile = join(root, "docs", "SPEC-SOURCES.md");

type Upload = ExamRules["uploads"][number];

const text = (key: string) => (en as Record<string, string>)[key] ?? key;
const kb = ({ min, max }: Upload["official"]["kb"]) => (min === null ? `up to ${max} KB` : `${min}-${max} KB`);
const px = ({ width, height }: { width: number; height: number }) => `${width} x ${height} px`;

export function readExams(): ExamRules[] {
  return readdirSync(examsFolder)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => examRules.parse(JSON.parse(readFileSync(join(examsFolder, file), "utf8"))));
}

function officialSize({ pixels, pixelRange, cm, dpi }: Upload["official"]): string {
  const parts = [
    pixels && px(pixels),
    pixelRange && `${px(pixelRange.min)} to ${px(pixelRange.max)}`,
    cm && `${cm.width} x ${cm.height} cm`,
    dpi && `${dpi} DPI`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Not stated";
}

function renderExam(exam: ExamRules): string {
  const lines = [
    `## ${exam.name}`,
    "",
    `- **Checked for:** ${exam.checkedFor.join("; ")}`,
    `- **Last checked:** ${exam.lastChecked}`,
  ];
  if (exam.recheck) lines.push(`- **Check again on:** ${exam.recheck.on}. ${text(`recheck.${exam.recheck.why}`)}`);
  lines.push(
    `- **Live photo in the form:** ${exam.livePhoto.needed === "yes" ? "Yes, required" : "Optional"}`,
    "",
    "| File | Official KB | Official size | Our tool makes | Source |",
    "|---|---|---|---|---|",
    ...exam.uploads.map(
      ({ type, official, output, sourceIds }) =>
        `| ${text(`upload.${type}`)} | ${kb(official.kb)} | ${officialSize(official)} | ${px(output.pixels)}, ${kb(output.kb)}, \`${output.fileName}\` | ${sourceIds.join(", ")} |`,
    ),
    "",
  );
  for (const { type, official, output } of exam.uploads) {
    lines.push(`**${text(`upload.${type}`)} rules:** ${official.rules.map((key) => text(`rule.${key}`)).join(". ")}.`, "");
    if (output.ourChoice) lines.push(`*Our choice:* ${text(`choice.${output.ourChoice}`)}`, "");
  }
  if (exam.livePhoto.rules.length > 0) {
    lines.push(`**Live photo rules:** ${exam.livePhoto.rules.map((key) => text(`rule.${key}`)).join(". ")}.`, "");
  }
  if (exam.notes.length > 0) lines.push("**Good to know**", "", ...exam.notes.map((note) => `- ${text(`note.${note}`)}`), "");
  lines.push(
    "**Sources**",
    "",
    ...exam.sources.map(
      ({ id, title, url, documentDate, readFrom }) =>
        `- \`${id}\`: [${title}](${url}). ${documentDate ? `Dated ${documentDate}.` : "No date shown."} ${readFrom === "document" ? "Read in full text." : "**Seen only through search results.**"}`,
    ),
    "",
  );
  return lines.join("\n");
}

export function renderSpecSources(exams: ExamRules[]): string {
  return [
    "# Exam rules and where they come from",
    "",
    "This file is made automatically from `src/data/exams/`. Do not edit it by hand.",
    "Change the rule file, then run `npm run sources`.",
    "",
    "- **Official** columns show what the exam's own document says.",
    "- **Our tool makes** shows the file we create. It always stays inside the official limits.",
    "- A date is the one on the document or, if it has none, the date stored in the PDF file.",
    "",
    ...exams.map(renderExam),
  ].join("\n");
}

if (import.meta.main) {
  writeFileSync(outputFile, renderSpecSources(readExams()));
  console.log("Updated docs/SPEC-SOURCES.md");
}
