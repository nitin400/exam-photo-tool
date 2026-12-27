import { examRules, type ExamRules } from "./schema";

// Only pages use this file, while building. It must not reach the visitor's
// browser, because it brings the whole rule checker with it.
const files = import.meta.glob<unknown>("./exams/*.json", { eager: true, import: "default" });

// The order on the home page.
const ORDER = ["ssc", "upsc", "ibps", "sbi", "rbi", "sebi", "nabard", "mpsc"];

export const exams: ExamRules[] = Object.values(files)
  .map((file) => examRules.parse(file))
  .sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
