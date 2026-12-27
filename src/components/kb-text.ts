import type { Upload } from "../data/schema";
import type { GetText } from "../i18n/get-text";

export function kbText({ min, max }: Upload["official"]["kb"], t: GetText): string {
  return min === null ? t("tool.kbUpTo", { max }) : t("tool.kb", { min, max });
}
