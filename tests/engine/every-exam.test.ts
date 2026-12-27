import { describe, expect, it } from "vitest";
import { readExams } from "../../scripts/spec-sources.ts";
import type { Upload } from "../../src/data/schema";
import type { CheckId, CheckStatus } from "../../src/engine/checks";
import { makeFile, type MadeFile } from "../../src/engine/make-file";
import type { Pixels } from "../../src/engine/pixels";
import { declarationPaper, portrait, signaturePaper, threeSignatures, thumbPaper } from "./samples";
import { openJpeg } from "./setup";

const once = (draw: () => Pixels) => {
  let picture: Pixels | undefined;
  return () => (picture ??= draw());
};
// Large enough for UPSC, where only the part around the face is used.
const LARGE = { width: 1200, height: 1600 };
const white = once(() => portrait([244, 244, 242], LARGE));
const blue = once(() => portrait([70, 120, 190], LARGE));

const samples: Record<string, Record<"scan" | "phone photo", () => Pixels>> = {
  photo: { scan: white, "phone photo": once(() => portrait([240, 240, 238], { ...LARGE, grain: 26 })) },
  signature: { scan: once(() => signaturePaper()), "phone photo": once(() => signaturePaper({ phonePhoto: true })) },
  three: { scan: once(() => threeSignatures()), "phone photo": once(() => threeSignatures({ phonePhoto: true })) },
  thumb: { scan: once(() => thumbPaper()), "phone photo": once(() => thumbPaper({ phonePhoto: true })) },
  declaration: { scan: once(() => declarationPaper()), "phone photo": once(() => declarationPaper({ phonePhoto: true })) },
};

function sampleFor({ type, official }: Upload, kind: "scan" | "phone photo"): Pixels {
  if (official.rules.includes("solid-background")) return blue();
  return samples[official.rules.includes("three-signatures") ? "three" : type]![kind]();
}

// Several exams share the same rules. The engine only sees the rules, so equal
// rules need the work only once.
const made = new Map<string, Promise<MadeFile>>();
function make(upload: Upload, kind: "scan" | "phone photo"): Promise<MadeFile> {
  const { type, official, output } = upload;
  const key = JSON.stringify([type, official, output, kind]);
  if (!made.has(key)) made.set(key, makeFile(sampleFor(upload, kind), upload));
  return made.get(key)!;
}

const statuses = ({ checks }: MadeFile) =>
  Object.fromEntries(checks.map(({ id, status }) => [id, status])) as Partial<Record<CheckId, CheckStatus>>;

for (const exam of readExams()) {
  describe(exam.name, () => {
    for (const upload of exam.uploads) {
      const { official, output } = upload;

      it.each(["scan", "phone photo"] as const)(`${upload.type} from a %s passes every check`, async (kind) => {
        const { file, checks } = await make(upload, kind);
        const problems = checks.filter(({ status }) => status !== "pass");
        expect(problems).toEqual([]);

        // Do not trust our own checks: open the file with a separate decoder
        // and compare it with the official numbers.
        const opened = await openJpeg(file!.bytes);
        expect([opened.width, opened.height]).toEqual([output.pixels.width, output.pixels.height]);
        expect(file!.bytes.length).toBeLessThanOrEqual(official.kb.max * 1000);
        expect(file!.bytes.length).toBeGreaterThanOrEqual((official.kb.min ?? 0) * 1024);
        expect(file!.quality).toBeGreaterThanOrEqual(75);
      });
    }

    const signature = exam.uploads.find(({ type, official }) => type === "signature" && official.pixels);
    if (signature) {
      it("signature can be made larger instead of padded", async () => {
        const made = await makeFile(sampleFor(signature, "phone photo"), signature, { whenTooSmall: "enlarge" });
        const { file } = made;
        const opened = await openJpeg(file!.bytes);
        expect([opened.width, opened.height]).toEqual([420, 180]);
        expect([file!.width, file!.height, file!.padded]).toEqual([420, 180, false]);
        expect(statuses(made)).toMatchObject({ "file-size": "pass", pixels: "warn" });
      });
    }
  });
}
