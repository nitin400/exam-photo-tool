import type { Upload } from "../data/schema";
import type { CleanedPaper } from "./clean-paper";
import { faceShare, type Face } from "./face";
import { readJpeg } from "./jpeg";
import { brightness, type Area, type Pixels } from "./pixels";

// "fail" is only for things we measure exactly, such as KB and pixels.
// "warn" is for estimates, such as blur, where a person should take a look.
export type CheckStatus = "pass" | "warn" | "fail";

export type CheckId =
  | "format"
  | "file-size"
  | "pixels"
  | "dpi"
  | "ink-found"
  | "clear-edges"
  | "ink-colour"
  | "not-sideways"
  | "signature-count"
  | "sharpness"
  | "original-size"
  | "background"
  | "background-changed"
  | "one-face"
  | "face-size"
  | "whole-head"
  | "looks-straight";

export interface Check {
  id: CheckId;
  status: CheckStatus;
}

export function checkFile(file: Uint8Array, { official, output }: Upload): Check[] {
  const facts = readJpeg(file);
  if (!facts) return [{ id: "format", status: "fail" }];

  // The size must be right whether 1 KB means 1000 or 1024 bytes.
  const bigEnough = file.length >= (official.kb.min ?? 0) * 1024;
  const smallEnough = file.length <= official.kb.max * 1000;

  return [
    { id: "format", status: facts.baseline ? "pass" : "fail" },
    { id: "file-size", status: bigEnough && smallEnough ? "pass" : "fail" },
    { id: "pixels", status: checkPixels(facts, official, output) },
    { id: "dpi", status: facts.dpi === output.dpi ? "pass" : "fail" },
  ];
}

function checkPixels(
  { width, height }: { width: number; height: number },
  official: Upload["official"],
  output: Upload["output"],
): CheckStatus {
  if (width === output.pixels.width && height === output.pixels.height) return "pass";
  // Some guides call their size "preferred". A larger picture of exactly the
  // same shape may be accepted, but the user should know about it.
  const sameShape = width * output.pixels.height === height * output.pixels.width;
  return official.pixels && sameShape && width > output.pixels.width ? "warn" : "fail";
}

export function checkInk(cleaned: CleanedPaper | null, { type, official }: Upload): Check[] {
  if (!cleaned) return [{ id: "ink-found", status: "fail" }];
  const checks: Check[] = [
    { id: "ink-found", status: "pass" },
    // A table edge or a pen next to the paper looks like ink that is cut off.
    { id: "clear-edges", status: cleaned.touchesEdge ? "warn" : "pass" },
  ];

  const allowed = official.rules.includes("black-ink")
    ? ["black"]
    : official.rules.includes("black-or-blue-ink")
      ? ["black", "blue"]
      : null;
  if (allowed) checks.push({ id: "ink-colour", status: allowed.includes(cleaned.colour) ? "pass" : "warn" });
  if (official.rules.includes("three-signatures")) {
    checks.push({ id: "signature-count", status: cleaned.lines === 3 ? "pass" : "warn" });
  } else if (type === "signature") {
    // Most rejected examples in SSC's notice are signatures turned sideways.
    checks.push({ id: "not-sideways", status: cleaned.ink.height > cleaned.ink.width ? "warn" : "pass" });
  }
  return checks;
}

// Our sharp test pictures score 0.4 or more. A spread of 2 pixels, which the eye
// can see, scores below 0.2.
const BLURRED_BELOW = 0.2;

// How steep the sharpest edges are, from 0 (all blur) to about 1. Give it the
// uncleaned picture at its final size: blur that disappears when the picture
// gets smaller does not count.
export function edgeSharpness({ data, width, height }: Pixels): number {
  const shades = new Float32Array(width * height);
  for (let i = 0; i < shades.length; i++) {
    shades[i] = brightness(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!);
  }
  const slopes = new Float32Array(shades.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const at = y * width + x;
      const across = (shades[at + 1]! - shades[at - 1]!) / 2;
      const down = (shades[at + width]! - shades[at - width]!) / 2;
      slopes[at] = Math.hypot(across, down);
    }
  }
  const at = (sorted: Float32Array, share: number) => sorted[Math.floor((sorted.length - 1) * share)]!;
  const steepest = at(slopes.sort(), 0.995);
  const sorted = shades.sort();
  const contrast = at(sorted, 0.995) - at(sorted, 0.005);
  return contrast < 1 ? 0 : steepest / contrast;
}

export function checkOriginal(atFinalSize: Pixels, area: Area): Check[] {
  const { width, height } = atFinalSize;
  const sharp = edgeSharpness(atFinalSize) >= BLURRED_BELOW;
  // Making a small picture bigger cannot add detail.
  const largeEnough = area.width >= width * 0.95 && area.height >= height * 0.95;
  return [
    { id: "sharpness", status: sharp ? "pass" : "warn" },
    { id: "original-size", status: largeEnough ? "pass" : "warn" },
  ];
}

// All of these are estimates. On the nine sample photos in UPSC's instructions
// they agree with UPSC every time: two accepted, seven rejected.
export function checkFace(faces: Face[], { width, height }: Pixels, rules: string[]): Check[] {
  const face = faces[0];
  if (!face || faces.length > 1) return [{ id: "one-face", status: "warn" }];
  const { box, leftEye, rightEye, nose, leftEar, rightEar } = face;

  const largeEnough = (box.width * box.height) / (width * height) >= faceShare(rules).least;

  const middle = (box.x + box.width / 2) / width;
  const wholeHead =
    leftEar.x >= -0.03 * width &&
    rightEar.x <= 1.03 * width &&
    box.y >= 0.3 * box.height && // room for the forehead and hair
    box.y + box.height <= 1.02 * height &&
    middle > 0.38 &&
    middle < 0.62;

  // From the front, the nose is halfway between the ears and the eyes are level.
  const turned = (nose.x - leftEar.x) / (rightEar.x - leftEar.x);
  const tilt = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI);
  const straight = turned > 0.28 && turned < 0.72 && Math.abs(tilt) < 12;

  const status = (good: boolean): CheckStatus => (good ? "pass" : "warn");
  return [
    { id: "one-face", status: "pass" },
    { id: "face-size", status: status(largeEnough) },
    { id: "whole-head", status: status(wholeHead) },
    { id: "looks-straight", status: status(straight) },
  ];
}

// When the face fills the photo, hair reaches the sides. This is an oval that is a
// little larger than the head.
export function nearHead({ box }: Face): IsPerson {
  return (x, y) => {
    const across = (x - box.x - box.width / 2) / (box.width * 0.72);
    return Math.hypot(across, (y - box.y - box.height * 0.3) / box.height) < 1;
  };
}

type IsPerson = (x: number, y: number) => boolean;

// Looks at the two upper side strips of a photo, where only background should be.
export function checkBackground(photo: Pixels, rules: string[], isPerson: IsPerson = () => false): Check[] {
  const wanted = (["white-background", "light-background", "solid-background"] as const).find((rule) =>
    rules.includes(rule),
  );
  if (!wanted) return [];

  const stripWidth = Math.max(2, Math.round(photo.width * 0.08));
  const stripHeight = Math.round(photo.height * 0.4);
  const shades: number[] = [];
  const sum = [0, 0, 0];
  for (let y = 0; y < stripHeight; y++) {
    for (let i = 0; i < stripWidth * 2; i++) {
      const x = i < stripWidth ? i : photo.width - 1 - (i - stripWidth);
      if (isPerson(x, y)) continue;
      const at = (y * photo.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) sum[channel]! += photo.data[at + channel]!;
      shades.push(brightness(photo.data[at]!, photo.data[at + 1]!, photo.data[at + 2]!));
    }
  }
  // The person hides nearly everything, so there is nothing to judge.
  if (shades.length < stripWidth * stripHeight * 2 * 0.03) return [];
  const colour = sum.map((value) => value / shades.length);
  const average = shades.reduce((total, shade) => total + shade, 0) / shades.length;
  const variation = Math.sqrt(shades.reduce((total, shade) => total + (shade - average) ** 2, 0) / shades.length);
  const tint = Math.max(...colour) - Math.min(...colour);

  const even = variation <= 22;
  const good = {
    "white-background": even && average >= 215 && tint <= 25,
    "light-background": even && average >= 170,
    "solid-background": even,
  }[wanted];
  return [{ id: "background", status: good ? "pass" : "warn" }];
}
