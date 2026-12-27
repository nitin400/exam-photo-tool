// A picture as plain numbers: 4 values (red, green, blue, alpha) per pixel.
// The browser's ImageData has the same shape.
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// How many times wider and higher the sharper version of a signature is.
export const ENLARGE = 3;

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function whitePixels(width: number, height: number): Pixels {
  return { data: new Uint8ClampedArray(width * height * 4).fill(255), width, height };
}

export function fullArea({ width, height }: Pixels): Area {
  return { x: 0, y: 0, width, height };
}

// The largest centred area with the same shape as width x height.
export function centredArea(source: Pixels, width: number, height: number): Area {
  const scale = Math.min(source.width / width, source.height / height);
  const area = { width: width * scale, height: height * scale };
  return { x: (source.width - area.width) / 2, y: (source.height - area.height) / 2, ...area };
}

// Turns a picture a quarter turn to the right.
export function turnRight({ data, width, height }: Pixels): Pixels {
  const from = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const to = new Uint32Array(from.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) to[x * height + (height - 1 - y)] = from[y * width + x]!;
  }
  return { data: new Uint8ClampedArray(to.buffer), width: height, height: width };
}

export function brightness(red: number, green: number, blue: number): number {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}
