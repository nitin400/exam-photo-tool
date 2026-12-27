import { readExams } from "../../scripts/spec-sources.ts";
import type { Upload } from "../../src/data/schema";
import type { Check, CheckId } from "../../src/engine/checks";
import type { Pixels } from "../../src/engine/pixels";

const exams = readExams();
export const upload = (exam: string, type: Upload["type"]): Upload =>
  exams.find(({ id }) => id === exam)!.uploads.find((entry) => entry.type === type)!;

export const status = (checks: Check[], id: CheckId) => checks.find((check) => check.id === id)?.status;

export const pixel = ({ data, width }: Pixels, x: number, y: number) =>
  [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3)];
