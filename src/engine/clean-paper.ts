import { brightness, whitePixels, type Area, type Pixels } from "./pixels";
import { resize } from "./resize";

// Turns a phone photo of ink on paper into clean ink on pure white.
// The ink keeps its own colour: we remove the paper, we never recolour ink.

const WORKING_SIZE = 1400;
const GRID = 24;
const LEAST_CONTRAST = 0.15;
// Shades paler than this are uneven paper, not ink.
const PAPER_UNEVENNESS = 0.07;

export type InkColour = "black" | "blue" | "other";

export interface CleanedPaper {
  pixels: Pixels;
  // The smallest box around all ink.
  ink: Area;
  colour: InkColour;
  // True when something dark runs over the edge of the selected area.
  touchesEdge: boolean;
  // How many separate lines of ink there are, from top to bottom.
  lines: number;
}

// The brightest common shade in each part of the image is the paper there.
// Comparing each pixel with the paper around it removes shadows.
function measurePaper({ data, width, height }: Pixels): Float32Array {
  const paper = new Float32Array(GRID * GRID * 3);
  const counts = new Uint32Array(256);
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      const x0 = Math.floor((column * width) / GRID);
      const x1 = Math.max(x0 + 1, Math.floor(((column + 1) * width) / GRID));
      const y0 = Math.floor((row * height) / GRID);
      const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * height) / GRID));
      const brightest = (x1 - x0) * (y1 - y0) * 0.15;
      for (let channel = 0; channel < 3; channel++) {
        counts.fill(0);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) counts[data[(y * width + x) * 4 + channel]!]!++;
        }
        let shade = 255;
        for (let seen = counts[255]!; seen < brightest && shade > 0; ) seen += counts[--shade]!;
        paper[(row * GRID + column) * 3 + channel] = shade;
      }
    }
  }
  // A cell full of ink has no visible paper, so take the paper from its
  // brightest neighbour. The darkest-neighbour step then undoes the change
  // everywhere else, so the edge of a shadow stays where it was.
  const filled = combineNeighbours(combineNeighbours(paper, Math.max), Math.min);
  // Smooth, so there are no visible squares.
  return blurGrid(filled);
}

function combineNeighbours(grid: Float32Array, combine: (...values: number[]) => number): Float32Array {
  const result = new Float32Array(grid.length);
  const clamp = (value: number) => Math.min(GRID - 1, Math.max(0, value));
  for (let row = 0; row < GRID; row++) {
    for (let column = 0; column < GRID; column++) {
      for (let channel = 0; channel < 3; channel++) {
        const values: number[] = [];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            values.push(grid[(clamp(row + dy) * GRID + clamp(column + dx)) * 3 + channel]!);
          }
        }
        result[(row * GRID + column) * 3 + channel] = combine(...values);
      }
    }
  }
  return result;
}

const blurGrid = (grid: Float32Array) =>
  combineNeighbours(grid, (...values) => values.reduce((sum, value) => sum + value, 0) / values.length);

// Divides every pixel by the paper shade around it. Paper becomes white.
function flattenLight(source: Pixels): Pixels {
  const { data, width, height } = source;
  const paper = measurePaper(source);
  const result = whitePixels(width, height);
  for (let y = 0; y < height; y++) {
    const gridY = Math.min(GRID - 1, Math.max(0, ((y + 0.5) * GRID) / height - 0.5));
    const top = Math.min(GRID - 2, Math.floor(gridY));
    const down = gridY - top;
    for (let x = 0; x < width; x++) {
      const gridX = Math.min(GRID - 1, Math.max(0, ((x + 0.5) * GRID) / width - 0.5));
      const left = Math.min(GRID - 2, Math.floor(gridX));
      const across = gridX - left;
      const corner = (top * GRID + left) * 3;
      const at = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const upper = paper[corner + channel]! * (1 - across) + paper[corner + 3 + channel]! * across;
        const below = corner + GRID * 3 + channel;
        const lower = paper[below]! * (1 - across) + paper[below + 3]! * across;
        const shade = upper * (1 - down) + lower * down;
        result.data[at + channel] = (data[at + channel]! / Math.max(1, shade)) * 255;
      }
    }
  }
  return result;
}

function measureDarkness({ data }: Pixels): Float32Array {
  const darkness = new Float32Array(data.length / 4);
  for (let i = 0; i < darkness.length; i++) {
    darkness[i] = 1 - brightness(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!) / 255;
  }
  return darkness;
}

// Otsu's method: finds the darkness that best splits the pixels into two
// groups, paper and ink. It never goes below the grain of the paper itself.
function inkThreshold(darkness: Float32Array): number {
  const counts = new Float64Array(256);
  for (const value of darkness) counts[Math.min(255, Math.max(0, Math.round(value * 255)))]!++;

  let total = 0;
  for (let i = 0; i < 256; i++) total += i * counts[i]!;
  let best = 0;
  let threshold = 0;
  let paperCount = 0;
  let paperSum = 0;
  for (let i = 0; i < 255; i++) {
    paperCount += counts[i]!;
    paperSum += i * counts[i]!;
    const inkCount = darkness.length - paperCount;
    if (paperCount === 0 || inkCount === 0) continue;
    const gap = paperSum / paperCount - (total - paperSum) / inkCount;
    const score = paperCount * inkCount * gap * gap;
    if (score > best) [best, threshold] = [score, i];
  }

  // The middle pixel is paper, because ink covers less than half the page.
  const levelBelow = (share: number) => {
    let seen = 0;
    let level = 0;
    while (level < 255 && (seen += counts[level]!) < darkness.length * share) level++;
    return level;
  };
  const middle = levelBelow(0.5);
  const grain = (middle - levelBelow(0.16)) * 5;
  return Math.max(LEAST_CONTRAST, threshold / 255, (middle + grain) / 255);
}

// Finds connected blobs of ink and drops dust. Dots over letters are bigger
// than dust, so they stay.
function findInk(darkness: Float32Array, threshold: number, width: number): { mask: Uint8Array; count: number } {
  const mask = new Uint8Array(darkness.length);
  const stack = new Int32Array(darkness.length);
  const blobs: { start: number; size: number }[] = [];
  const order: number[] = [];

  for (let start = 0; start < darkness.length; start++) {
    if (mask[start] || darkness[start]! <= threshold) continue;
    let waiting = 1;
    let size = 0;
    stack[0] = start;
    mask[start] = 1;
    const first = order.length;
    while (waiting > 0) {
      const at = stack[--waiting]!;
      order.push(at);
      size++;
      const x = at % width;
      for (let dy = -width; dy <= width; dy += width) {
        for (let dx = -1; dx <= 1; dx++) {
          const next = at + dy + dx;
          if (x + dx < 0 || x + dx >= width || next < 0 || next >= darkness.length) continue;
          if (mask[next] || darkness[next]! <= threshold) continue;
          mask[next] = 1;
          stack[waiting++] = next;
        }
      }
    }
    blobs.push({ start: first, size });
  }

  const smallest = Math.max(12, Math.max(0, ...blobs.map(({ size }) => size)) * 0.001);
  let count = 0;
  for (const { start, size } of blobs) {
    if (size >= smallest) count += size;
    else for (let i = start; i < start + size; i++) mask[order[i]!] = 0;
  }
  return { mask, count };
}

function boxAround(mask: Uint8Array, width: number): Area {
  let [left, right, top, bottom] = [width, -1, -1, 0];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    if (x < left) left = x;
    if (x > right) right = x;
    if (top < 0) top = y;
    bottom = y;
  }
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function grow(area: Area, share: number, width: number, height: number): Area {
  const x = Math.max(0, Math.floor(area.x - area.width * share));
  const y = Math.max(0, Math.floor(area.y - area.height * share));
  const right = Math.min(width, Math.ceil(area.x + area.width * (1 + share)));
  const bottom = Math.min(height, Math.ceil(area.y + area.height * (1 + share)));
  return { x, y, width: right - x, height: bottom - y };
}

// Counts bands of ink from top to bottom. A thin band, such as a dot or an
// underline, belongs to the signature next to it.
function countLines(mask: Uint8Array, width: number, ink: Area): number {
  const bands: { from: number; to: number }[] = [];
  for (let y = ink.y; y < ink.y + ink.height; y++) {
    let amount = 0;
    for (let x = ink.x; x < ink.x + ink.width; x++) amount += mask[y * width + x]!;
    if (amount <= ink.width * 0.004) continue;
    const last = bands.at(-1);
    if (last && y - last.to <= ink.height * 0.02) last.to = y;
    else bands.push({ from: y, to: y });
  }
  const tallest = Math.max(...bands.map(({ from, to }) => to - from + 1));
  return bands.filter(({ from, to }) => to - from + 1 >= tallest * 0.35).length;
}

function nameColour(paper: Pixels, darkness: Float32Array, mask: Uint8Array, threshold: number): InkColour {
  const sum = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < mask.length; i++) {
    // Skip the soft edge of each line, where ink and paper mix.
    if (!mask[i] || darkness[i]! < threshold * 1.3) continue;
    for (let channel = 0; channel < 3; channel++) sum[channel]! += paper.data[i * 4 + channel]!;
    count++;
  }
  if (count === 0) return "black";
  const [red, green, blue] = sum.map((value) => value / count) as [number, number, number];
  if (blue - (red + green) / 2 > 35) return "blue";
  return Math.max(red, green, blue) - Math.min(red, green, blue) > 45 ? "other" : "black";
}

// keepShades is for thumb impressions: their pale ridges must not be removed.
// Returns null when there is no ink on the paper.
export function cleanPaper(source: Pixels, area: Area, keepShades: boolean): CleanedPaper | null {
  const scale = Math.min(1, WORKING_SIZE / Math.max(area.width, area.height));
  const width = Math.max(GRID, Math.round(area.width * scale));
  const height = Math.max(GRID, Math.round(area.height * scale));
  const flat = flattenLight(resize(source, width, height, area));
  const darkness = measureDarkness(flat);
  const threshold = inkThreshold(darkness);
  const { mask, count } = findInk(darkness, threshold, width);
  if (count < mask.length * 0.0003) return null;

  const pixels = whitePixels(width, height);
  const softStart = threshold * 0.5;
  for (let i = 0; i < mask.length; i++) {
    let strength = Math.min(1, Math.max(0, (darkness[i]! - softStart) / (threshold - softStart)));
    if (keepShades) strength = Math.min(1, Math.max(0, (darkness[i]! - PAPER_UNEVENNESS) / (LEAST_CONTRAST - PAPER_UNEVENNESS)));
    else if (strength > 0 && !touchesInk(mask, i, width)) strength = 0;
    for (let channel = 0; channel < 3; channel++) {
      pixels.data[i * 4 + channel] = 255 - (255 - flat.data[i * 4 + channel]!) * strength;
    }
  }
  const inkOnly = boxAround(mask, width);
  // The outer ridges of a thumb are too pale to count as ink, so leave room.
  const ink = keepShades ? grow(inkOnly, 0.08, width, height) : inkOnly;
  return {
    pixels,
    ink,
    colour: nameColour(flat, darkness, mask, threshold),
    touchesEdge:
      inkOnly.x === 0 || inkOnly.y === 0 || inkOnly.x + inkOnly.width === width || inkOnly.y + inkOnly.height === height,
    lines: countLines(mask, width, ink),
  };
}

// True for ink and for the soft edge right next to it.
function touchesInk(mask: Uint8Array, at: number, width: number): boolean {
  const x = at % width;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (x + dx >= 0 && x + dx < width && mask[at + dy * width + dx]) return true;
    }
  }
  return false;
}
