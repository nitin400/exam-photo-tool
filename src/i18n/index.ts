import type { Upload } from "../data/schema";
import en from "./en.json";
import { textGetter, type GetText, type Texts } from "./get-text";
import hi from "./hi.json";
import mr from "./mr.json";

// Only pages use this file, while building, because it holds every text in every
// language. The tool gets just the texts it needs, from toolTexts().
export type { GetText, TextKey } from "./get-text";

// To add a language: copy en.json, translate it, and add it here. TypeScript
// reports an error if any text is missing.
export const LANGUAGES = {
  en: { name: "English", dates: "en-IN", texts: en },
  hi: { name: "हिन्दी", dates: "hi-IN-u-nu-latn", texts: hi },
  mr: { name: "मराठी", dates: "mr-IN-u-nu-latn", texts: mr },
} satisfies Record<string, { name: string; dates: string; texts: Texts }>;
export type Language = keyof typeof LANGUAGES;

export const getText = (language: Language): GetText => textGetter(LANGUAGES[language].texts);

// English has the short addresses: /privacy/, but /hi/privacy/.
export const pathIn = (language: Language, path: string) => (language === "en" ? path : `/${language}${path}`);

// For getStaticPaths() of every page in src/pages/[...language]/.
export const languagePages = (Object.keys(LANGUAGES) as Language[]).map((language) => ({
  params: { language: language === "en" ? undefined : language },
  props: { language },
}));

export const showDate = (language: Language, date: string) =>
  new Date(date).toLocaleDateString(LANGUAGES[language].dates, { dateStyle: "long", timeZone: "UTC" });

const TOOL_TEXTS = /^(tool|step|choose|crop|result|status|version|background|check|error|upload)\./;

const pick = (language: Language, wanted: (key: string) => boolean) =>
  Object.fromEntries(Object.entries(LANGUAGES[language].texts).filter(([key]) => wanted(key))) as Partial<Texts>;

export function toolTexts(language: Language, uploads: Upload[]): Partial<Texts> {
  const rules = new Set(uploads.flatMap(({ official }) => official.rules.map((rule) => `rule.${rule}`)));
  return pick(language, (key) => TOOL_TEXTS.test(key) || rules.has(key));
}

export const customTexts = (language: Language) =>
  pick(language, (key) => TOOL_TEXTS.test(key) || key.startsWith("custom."));
