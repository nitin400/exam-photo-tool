import { z } from "astro/zod";
import en from "../i18n/en.json" with { type: "json" };

// The format of every file in src/data/exams/.
// "official" = what the exam's own document says.
// "output"   = the file our tool makes. It must stay inside the official limits.

const date = z.iso.date();
const size = z.strictObject({
  width: z.number().positive(),
  height: z.number().positive(),
});
const pixelSize = z.strictObject({
  width: z.int().positive(),
  height: z.int().positive(),
});

// Everything we explain in words is a short key here. The words themselves live
// in src/i18n, so they can be translated.
const textKey = (group: "rule" | "note" | "choice" | "recheck") =>
  z.string().refine((key) => `${group}.${key}` in en, { error: `This ${group} has no text in en.json` });
const rule = textKey("rule");

const source = z.strictObject({
  id: z.string(),
  title: z.string(),
  url: z.url({ protocol: /^https$/ }),
  // Null when the document shows no date.
  documentDate: date.nullable(),
  // "document": we read the document itself.
  // "search": we only saw it through search results, so it is weaker proof.
  readFrom: z.enum(["document", "search"]),
});

const upload = z.strictObject({
  type: z.enum(["photo", "signature", "thumb", "declaration"]),
  sourceIds: z.array(z.string()).min(1),
  official: z.strictObject({
    // min is null when the document gives only a maximum.
    kb: z.strictObject({ min: z.number().nullable(), max: z.number() }),
    pixels: pixelSize.optional(),
    pixelRange: z.strictObject({ min: pixelSize, max: pixelSize }).optional(),
    cm: size.optional(),
    dpi: z.int().optional(),
    maxFileNameLength: z.int().optional(),
    rules: z.array(rule).min(1),
  }),
  output: z.strictObject({
    pixels: pixelSize,
    dpi: z.int(),
    kb: z.strictObject({ min: z.number().nullable(), max: z.number() }),
    fileName: z.string().regex(/^[a-z-]+\.jpg$/),
    // Required whenever the official document does not settle the pixel size.
    ourChoice: textKey("choice").optional(),
  }),
});

export const examRules = z
  .strictObject({
    id: z.string(),
    name: z.string(),
    // Names of exams and forms, as the exam itself writes them.
    checkedFor: z.array(z.string()).min(1),
    lastChecked: date,
    recheck: z.strictObject({ on: date, why: textKey("recheck") }).optional(),
    sources: z.array(source).min(1),
    livePhoto: z.strictObject({
      needed: z.enum(["yes", "optional"]),
      sourceIds: z.array(z.string()).min(1),
      rules: z.array(rule),
    }),
    uploads: z.array(upload).min(1),
    // Conflicts and gaps in the official documents, and how we handle them.
    notes: z.array(textKey("note")),
  })
  .superRefine((exam, context) => {
    const problem = (path: PropertyKey[], message: string) =>
      context.addIssue({ code: "custom", path, message });

    const sourceIds = new Set(exam.sources.map(({ id }) => id));
    const checkSources = (ids: string[], path: PropertyKey[]) => {
      for (const id of ids) {
        if (!sourceIds.has(id)) problem(path, `Unknown source "${id}"`);
      }
    };
    checkSources(exam.livePhoto.sourceIds, ["livePhoto", "sourceIds"]);

    const types = exam.uploads.map(({ type }) => type);
    if (new Set(types).size !== types.length) problem(["uploads"], "Duplicate upload type");

    exam.uploads.forEach(({ official, output, sourceIds: ids }, index) => {
      const path = ["uploads", index];
      const { width, height } = output.pixels;
      checkSources(ids, [...path, "sourceIds"]);

      if (output.kb.max > official.kb.max) problem(path, "Output is above the official maximum KB");
      if ((output.kb.min ?? 0) < (official.kb.min ?? 0)) problem(path, "Output is below the official minimum KB");
      if ((output.kb.min ?? 0) >= output.kb.max) problem(path, "Output KB range is empty");

      if (official.pixels && (width !== official.pixels.width || height !== official.pixels.height)) {
        problem(path, "Output pixels differ from the official pixels");
      }
      if (official.pixelRange) {
        const { min, max } = official.pixelRange;
        if (width < min.width || height < min.height || width > max.width || height > max.height) {
          problem(path, "Output pixels are outside the official range");
        }
      }
      // Pixels win over centimetres, because some guides give both and they do not match.
      if (official.cm && !official.pixels) {
        const expected = (cm: number) => Math.round((cm / 2.54) * output.dpi);
        if (width !== expected(official.cm.width) || height !== expected(official.cm.height)) {
          problem(path, "Output pixels do not match the official centimetres at this DPI");
        }
      }
      if (official.dpi && official.dpi !== output.dpi) problem(path, "Output DPI differs from the official DPI");

      const settledOfficially = official.pixels || (official.cm && official.dpi);
      if (!settledOfficially && !output.ourChoice) problem(path, "Explain our pixel choice in ourChoice");

      if (official.maxFileNameLength && output.fileName.length > official.maxFileNameLength) {
        problem(path, "File name is too long");
      }
    });
  });

export type ExamRules = z.infer<typeof examRules>;
export type Upload = ExamRules["uploads"][number];
