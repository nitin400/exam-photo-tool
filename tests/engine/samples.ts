// Draws test pictures with code, so we never need a real person's photo or
// signature. The same numbers always give the same picture.
import { whitePixels, type Pixels } from "../../src/engine/pixels";

type Colour = [number, number, number];
type Point = [number, number];

export const BLACK_INK: Colour = [28, 28, 34];
export const BLUE_INK: Colour = [35, 55, 160];

function randomNumbers(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// How much ink covers each pixel, from 0 to 1.
export class Ink {
  readonly cover: Float32Array;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cover = new Float32Array(width * height);
  }

  dot(cx: number, cy: number, radius: number): this {
    for (let y = Math.max(0, Math.floor(cy - radius - 1)); y <= Math.min(this.height - 1, cy + radius + 1); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius - 1)); x <= Math.min(this.width - 1, cx + radius + 1); x++) {
        const amount = Math.min(1, Math.max(0, radius + 0.5 - Math.hypot(x - cx, y - cy)));
        const at = y * this.width + x;
        this.cover[at] = Math.max(this.cover[at]!, amount);
      }
    }
    return this;
  }

  line(points: Point[], thickness: number): this {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1]!;
      const [x1, y1] = points[i]!;
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (thickness / 4)) || 1;
      for (let s = 0; s <= steps; s++) {
        this.dot(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps, thickness / 2);
      }
    }
    return this;
  }

  // A joined-up scribble with loops, a dot and an underline.
  signature(left: number, top: number, width: number, height: number): this {
    const thickness = Math.max(2, height / 22);
    const points = Array.from({ length: 260 }, (_, i): Point => {
      const t = i / 259;
      return [
        left + width * (0.04 + 0.9 * t + 0.03 * Math.sin(t * 60)),
        top + height * (0.42 - (0.36 - 0.18 * t) * Math.sin(t * 38) * Math.cos(t * 7)),
      ];
    });
    this.line(points, thickness);
    this.dot(left + width * 0.62, top + height * 0.04, thickness * 0.8);
    return this.line([[left + width * 0.1, top + height * 0.93], [left + width * 0.85, top + height * 0.88]], thickness * 0.8);
  }

  handwriting(lines: number): this {
    const gap = this.height / (lines + 1);
    for (let row = 1; row <= lines; row++) {
      for (let word = 0; word < 7; word++) {
        const start = this.width * (0.06 + word * 0.128);
        const points = Array.from({ length: 50 }, (_, i): Point => [
          start + (i / 49) * this.width * 0.1,
          row * gap + Math.sin(i * 0.9 + word * 2 + row) * gap * (i % 11 === 0 ? 0.34 : 0.17),
        ]);
        this.line(points, Math.max(1.6, gap / 16));
      }
    }
    return this;
  }

  fingerprint(): this {
    const [cx, cy] = [this.width / 2, this.height / 2];
    const [rx, ry] = [this.width * 0.3, this.height * 0.4];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const [dx, dy] = [(x - cx) / rx, (y - cy) / ry];
        const edge = Math.hypot(dx, dy);
        if (edge > 1) continue;
        const ridge = 0.5 + 0.5 * Math.sin(Math.hypot(dx, dy * 0.7 + 0.2) * 75 + Math.sin(dx * 6) * 2);
        this.cover[y * this.width + x] = ridge * (0.55 + 0.35 * Math.sin(dx * 5 + dy * 3)) * Math.min(1, (1 - edge) * 8);
      }
    }
    return this;
  }
}

interface PaperOptions {
  colour?: Colour;
  // A phone photo has grey paper, a shadow across it, grain and dust.
  phonePhoto?: boolean;
  seed?: number;
}

export function paper(ink: Ink, { colour = BLACK_INK, phonePhoto = false, seed = 7 }: PaperOptions = {}): Pixels {
  const { width, height } = ink;
  const random = randomNumbers(seed);
  const cover = ink.cover.slice();
  if (phonePhoto) {
    for (let i = 0; i < 40; i++) cover[Math.floor(random() * cover.length)] = 0.8;
  }
  const picture = whitePixels(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      const slant = x / width + (y / height) * 0.6;
      const shadow = phonePhoto ? 0.92 - 0.34 / (1 + Math.exp((0.8 - slant) * 14)) : 1;
      const warm: Colour = phonePhoto ? [240, 234, 220] : [255, 255, 255];
      for (let channel = 0; channel < 3; channel++) {
        const mixed = warm[channel]! * (1 - cover[at]!) + colour[channel]! * cover[at]!;
        const grain = phonePhoto ? (random() + random() - 1) * 12 : 0;
        picture.data[at * 4 + channel] = mixed * shadow + grain;
      }
    }
  }
  return picture;
}

// A simple head and shoulders with hair, eyes and a striped shirt.
export function portrait(background: Colour, { width = 900, height = 1200, grain = 6, wideHair = false } = {}): Pixels {
  const hair = wideHair ? [1.0, 0.5, 0.45] : [0.62, 0.36, 0.32];
  const random = randomNumbers(3);
  const picture = whitePixels(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [u, v] = [(x / width - 0.5) * 2, y / height];
      const face = Math.hypot(u / 0.52, (v - 0.44) / 0.3);
      let colour = background;
      if (Math.hypot(u / hair[0]!, (v - hair[1]!) / hair[2]!) < 1) colour = Math.sin(x * 0.35 + y * 0.05) > 0 ? [38, 28, 24] : [66, 50, 42];
      if (v > 0.78 && Math.abs(u) < 0.35 + (v - 0.78) * 3) colour = Math.sin(x * 0.09) > 0.3 ? [40, 70, 120] : [225, 228, 235];
      if (face < 1) {
        const light = 1 - 0.22 * u - 0.1 * face;
        colour = [205 * light, 158 * light, 128 * light];
        if (Math.hypot((Math.abs(u) - 0.22) / 0.07, (v - 0.41) / 0.014) < 1) colour = [30, 24, 22];
        if (Math.hypot(u / 0.18, (v - 0.58) / 0.012) < 1) colour = [150, 70, 70];
      }
      for (let channel = 0; channel < 3; channel++) {
        picture.data[(y * width + x) * 4 + channel] = colour[channel]! + (random() - 0.5) * grain;
      }
    }
  }
  return picture;
}

// Averages each pixel with its neighbours, twice sideways and twice downwards.
export function blur(source: Pixels, radius: number): Pixels {
  const { width, height } = source;
  let current = source;
  for (const sideways of [true, false, true, false]) {
    const next = whitePixels(width, height);
    const [lines, length] = sideways ? [height, width] : [width, height];
    for (let line = 0; line < lines; line++) {
      const at = (i: number) => {
        const inside = Math.min(length - 1, Math.max(0, i));
        return (sideways ? line * width + inside : inside * width + line) * 4;
      };
      for (let channel = 0; channel < 3; channel++) {
        let sum = 0;
        for (let i = -radius; i <= radius; i++) sum += current.data[at(i) + channel]!;
        for (let i = 0; i < length; i++) {
          next.data[at(i) + channel] = sum / (2 * radius + 1);
          sum += current.data[at(i + radius + 1) + channel]! - current.data[at(i - radius) + channel]!;
        }
      }
    }
    current = next;
  }
  return current;
}

export const signaturePaper = (options?: PaperOptions) =>
  paper(new Ink(1300, 700).signature(200, 180, 850, 330), options);

export const threeSignatures = (options?: PaperOptions) => {
  const ink = new Ink(1000, 1300);
  for (const top of [110, 510, 910]) ink.signature(200, top, 600, 240);
  return paper(ink, options);
};

export const thumbPaper = (options?: PaperOptions) => paper(new Ink(700, 700).fingerprint(), options);
export const declarationPaper = (options?: PaperOptions) => paper(new Ink(1600, 800).handwriting(6), options);
