import type { Upload } from "../data/schema";
import { encodeJpeg, padTo, setDpi } from "./jpeg";
import { ENLARGE, type Pixels } from "./pixels";

const LOWEST_QUALITY = 40;
const HIGHEST_QUALITY = 100;

// Portals do not say if 1 KB is 1000 or 1024 bytes, so stay valid for both.
export function safeBytes({ min, max }: Upload["output"]["kb"]): { min: number; max: number } {
  return { min: (min ?? 0) * 1024, max: max * 1000 };
}

// What to do when even the best quality is below the official minimum KB:
// "pad"     keeps the exact pixels and adds an invisible comment to the file.
// "enlarge" makes a sharper picture, 3 times as wide and high, in the same shape.
export type WhenTooSmall = "pad" | "enlarge";

export interface FittedFile {
  bytes: Uint8Array;
  width: number;
  height: number;
  quality: number;
  padded: boolean;
}

// Finds the best quality that stays under the maximum.
async function bestUnder(maximum: number, pixels: Pixels, fullColour: boolean) {
  let low = LOWEST_QUALITY;
  let high = HIGHEST_QUALITY;
  let best = { bytes: await encodeJpeg(pixels, low, fullColour), quality: low };
  while (low < high) {
    const quality = Math.ceil((low + high) / 2);
    const bytes = await encodeJpeg(pixels, quality, fullColour);
    if (bytes.length <= maximum) {
      best = { bytes, quality };
      low = quality;
    } else {
      high = quality - 1;
    }
  }
  return best;
}

// draw(width, height) must return the finished picture at that size.
export async function fitToSize(
  draw: (width: number, height: number) => Pixels,
  output: Upload["output"],
  { fullColour, whenTooSmall }: { fullColour: boolean; whenTooSmall: WhenTooSmall },
): Promise<FittedFile> {
  const { min, max } = safeBytes(output.kb);
  const { width, height } = output.pixels;

  const picture = draw(width, height);
  let enlarged = 1;
  let best = await bestUnder(max, picture, fullColour);
  if (best.bytes.length < min && !fullColour) {
    // Use the spare KB for finer colour detail before we think of padding.
    best = await bestUnder(max, picture, true);
  }
  if (best.bytes.length < min && whenTooSmall === "enlarge") {
    enlarged = ENLARGE;
    best = await bestUnder(max, draw(width * ENLARGE, height * ENLARGE), fullColour);
  }
  const padded = best.bytes.length < min;
  // Stay a little above the minimum instead of exactly on it.
  const target = Math.ceil(Math.min(min * 1.1, (min + max) / 2));
  const bytes = setDpi(padded ? padTo(best.bytes, target) : best.bytes, output.dpi);
  return { bytes, width: width * enlarged, height: height * enlarged, quality: best.quality, padded };
}
