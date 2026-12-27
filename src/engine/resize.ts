import { fullArea, whitePixels, type Area, type Pixels } from "./pixels";

const LOBES = 3;

function lanczos(distance: number): number {
  if (distance === 0) return 1;
  if (Math.abs(distance) >= LOBES) return 0;
  const x = Math.PI * distance;
  return (LOBES * Math.sin(x) * Math.sin(x / LOBES)) / (x * x);
}

// For every output position: which source positions to mix, and how much of each.
function mixingPlan(from: number, length: number, outputLength: number, sourceLength: number) {
  const step = length / outputLength;
  const spread = Math.max(1, step);
  const reach = LOBES * spread;
  return Array.from({ length: outputLength }, (_, index) => {
    const centre = from + (index + 0.5) * step - 0.5;
    const first = Math.max(0, Math.ceil(centre - reach));
    const last = Math.min(sourceLength - 1, Math.floor(centre + reach));
    const weights = new Float32Array(last - first + 1);
    let total = 0;
    for (let i = 0; i < weights.length; i++) total += weights[i] = lanczos((first + i - centre) / spread);
    for (let i = 0; i < weights.length; i++) weights[i]! /= total;
    return { first, weights };
  });
}

// Lanczos resize: slower than the browser's own, but keeps thin ink lines sharp
// and gives the same result on every device.
export function resize(source: Pixels, width: number, height: number, area: Area = fullArea(source)): Pixels {
  const columns = mixingPlan(area.x, area.width, width, source.width);
  const rows = mixingPlan(area.y, area.height, height, source.height);
  const firstRow = rows[0]!.first;
  const lastRow = rows.at(-1)!.first + rows.at(-1)!.weights.length - 1;

  // Pass 1: shrink sideways, only for the rows that pass 2 needs.
  const narrow = new Float32Array((lastRow - firstRow + 1) * width * 3);
  for (let y = firstRow; y <= lastRow; y++) {
    for (let x = 0; x < width; x++) {
      const { first, weights } = columns[x]!;
      let red = 0;
      let green = 0;
      let blue = 0;
      let from = (y * source.width + first) * 4;
      for (let i = 0; i < weights.length; i++, from += 4) {
        const weight = weights[i]!;
        red += source.data[from]! * weight;
        green += source.data[from + 1]! * weight;
        blue += source.data[from + 2]! * weight;
      }
      const to = ((y - firstRow) * width + x) * 3;
      narrow[to] = red;
      narrow[to + 1] = green;
      narrow[to + 2] = blue;
    }
  }

  // Pass 2: shrink downwards.
  const result = whitePixels(width, height);
  for (let y = 0; y < height; y++) {
    const { first, weights } = rows[y]!;
    for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < 3; channel++) {
        let value = 0;
        for (let i = 0; i < weights.length; i++) {
          value += narrow[((first + i - firstRow) * width + x) * 3 + channel]! * weights[i]!;
        }
        result.data[(y * width + x) * 4 + channel] = value;
      }
    }
  }
  return result;
}

// Fits an area inside a white image without stretching it, centred, with a margin.
export function placeOnWhite(source: Pixels, area: Area, width: number, height: number, margin = 0.05): Pixels {
  const space = Math.round(Math.min(width, height) * margin);
  const scale = Math.min((width - 2 * space) / area.width, (height - 2 * space) / area.height);
  const innerWidth = Math.max(1, Math.round(area.width * scale));
  const innerHeight = Math.max(1, Math.round(area.height * scale));
  const inner = resize(source, innerWidth, innerHeight, area);

  const result = whitePixels(width, height);
  const left = Math.floor((width - innerWidth) / 2);
  const top = Math.floor((height - innerHeight) / 2);
  for (let y = 0; y < innerHeight; y++) {
    const row = inner.data.subarray(y * innerWidth * 4, (y + 1) * innerWidth * 4);
    result.data.set(row, ((top + y) * width + left) * 4);
  }
  return result;
}
