// Safe for the visitor's browser: this file brings no texts with it.
export type TextKey = keyof typeof import("./en.json");
export type Texts = Record<TextKey, string>;
export type GetText = (key: TextKey, values?: Record<string, string | number>) => string;

// "{size}" in a text is replaced by values.size.
export function textGetter(texts: Partial<Texts>): GetText {
  return (key, values = {}) =>
    (texts[key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}
