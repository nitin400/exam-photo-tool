import { describe, expect, it } from "vitest";
import en from "../src/i18n/en.json";
import hi from "../src/i18n/hi.json";
import mr from "../src/i18n/mr.json";

const entries = Object.entries(en) as [keyof typeof en, string][];

describe.each([
  ["Hindi", hi],
  ["Marathi", mr],
] as const)("%s texts", (_name, texts) => {
  it("have the same keys as English, in the same order", () => {
    expect(Object.keys(texts)).toEqual(Object.keys(en));
  });

  it("keep every {placeholder}", () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [key, text] of entries) expect(placeholders(texts[key]), key).toEqual(placeholders(text));
  });

  // A wrong number in a rule is worse than a clumsy sentence.
  it("keep every number", () => {
    const numbers = (text: string) => (text.match(/\d+(\.\d+)?/g) ?? []).sort();
    for (const [key, text] of entries) expect(numbers(texts[key]), key).toEqual(numbers(text));
  });

  it("are translated", () => {
    const left = entries.filter(([key, text]) => key !== "site.name" && (texts[key] === text || !/[\u0900-\u097f]/.test(texts[key])));
    expect(left.map(([key]) => key)).toEqual([]);
  });

  it("name buttons in help texts exactly as on the button", () => {
    const buttons = [texts["result.again"], texts["crop.turn"]];
    const quoted = Object.entries(texts).flatMap(([key, text]) =>
      key.startsWith("check.") ? [...text.matchAll(/“([^”]+)”/g)].map(([, name]) => name!) : [],
    );
    expect(quoted.length).toBeGreaterThanOrEqual(4);
    for (const name of quoted) expect(buttons).toContain(name);
  });
});
