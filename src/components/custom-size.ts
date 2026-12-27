import type { Upload } from "../data/schema";
import type { TextKey } from "../i18n/get-text";

// Turns the numbers that a user types into a size the tool can make.

export type CustomType = "photo" | "signature";
export type Unit = "ratio" | "pixels" | "cm";

// As typed, so an empty field is "".
export interface CustomSize {
  type: CustomType;
  minKb: string;
  maxKb: string;
  unit: Unit;
  width: string;
  height: string;
}

const DPI = 300; // a common print quality, for centimetres
const PIXELS = { min: 20, max: 3000 };
const KB = { min: 5, max: 5000 };
const LONGEST_RATIO = 10;
// For a ratio we choose the pixels. This many per KB give a sharp picture that
// still fits. A signature is mostly white, so the same KB hold more pixels.
const PIXELS_PER_KB = { photo: 2500, signature: 5000 };
const LONGEST_SIDE = 2000;

// Exams always have rules; the schema demands it. A size of the user's own has none.
export const isCustom = ({ official }: Upload) => official.rules.length === 0;

// Some people type 3,5 instead of 3.5.
const toNumber = (text: string) => Number(text.trim().replace(",", ".") || NaN);

export function customUpload(size: CustomSize): { upload: Upload } | { problem: TextKey } {
  const max = toNumber(size.maxKb);
  const min = size.minKb.trim() === "" ? null : toNumber(size.minKb);
  if (!(max >= KB.min && max <= KB.max) || (min !== null && !(min > 0))) return { problem: "custom.badKb" };
  // Forms count 1 KB as 1000 or 1024 bytes. The file must fit both ways.
  if (min !== null && min * 1.05 > max) return { problem: "custom.badGap" };

  const width = toNumber(size.width);
  const height = toNumber(size.height);
  if (size.unit === "ratio") {
    const ratio = width / height;
    if (!(width > 0 && height > 0 && ratio <= LONGEST_RATIO && ratio >= 1 / LONGEST_RATIO)) {
      return { problem: "custom.badRatio" };
    }
  }
  const pixels = toPixels(size, width, height, max);
  const fits = (side: number) => side >= PIXELS.min && side <= PIXELS.max;
  if (!fits(pixels.width) || !fits(pixels.height)) return { problem: "custom.badPixels" };

  const kb = { min, max };
  return {
    upload: {
      type: size.type,
      sourceIds: [],
      official: { kb, rules: [] },
      output: { pixels, dpi: DPI, kb, fileName: `${size.type}.jpg` },
    },
  };
}

function toPixels({ unit, type }: CustomSize, width: number, height: number, maxKb: number) {
  let scale = 1;
  if (unit === "cm") scale = DPI / 2.54;
  if (unit === "ratio") {
    const best = Math.sqrt((maxKb * PIXELS_PER_KB[type]) / (width * height));
    const shortest = PIXELS.min / Math.min(width, height);
    scale = Math.max(shortest, Math.min(best, LONGEST_SIDE / Math.max(width, height)));
  }
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// Changes the unit, and brings the numbers along where that makes sense.
export function inUnit(size: CustomSize, unit: Unit, pixels: { width: number; height: number }): Partial<CustomSize> {
  if (unit === "pixels") return { unit, width: String(pixels.width), height: String(pixels.height) };
  if (unit === "cm" && size.unit === "pixels") {
    const cm = (side: number) => String(Math.round((side / DPI) * 25.4) / 10);
    return { unit, width: cm(pixels.width), height: cm(pixels.height) };
  }
  return { unit }; // 3.5 : 4.5 is also a common size in centimetres
}
