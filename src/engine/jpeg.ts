import encode from "@jsquash/jpeg/encode.js";
import type { Pixels } from "./pixels";

// "baseline" is the oldest and most widely accepted kind of JPG. Some old
// portals cannot open the newer "progressive" kind, so we never make one.
// fullColour keeps thin coloured lines sharp; photos do not need it.
export async function encodeJpeg(pixels: Pixels, quality: number, fullColour: boolean): Promise<Uint8Array> {
  const file = await encode(pixels as ImageData, {
    quality,
    baseline: true,
    progressive: false,
    auto_subsample: false,
    chroma_subsample: fullColour ? 1 : 2,
  });
  return new Uint8Array(file);
}

const JFIF = [0x4a, 0x46, 0x49, 0x46, 0x00];

function hasJfifHeader(file: Uint8Array): boolean {
  return file[2] === 0xff && file[3] === 0xe0 && JFIF.every((byte, index) => file[6 + index] === byte);
}

// Writes the DPI into the file header, so software shows the right centimetres.
export function setDpi(file: Uint8Array, dpi: number): Uint8Array {
  if (!hasJfifHeader(file)) throw new Error("The JPG has no standard header");
  const result = file.slice();
  const header = new DataView(result.buffer);
  header.setUint8(13, 1); // 1 = dots per inch
  header.setUint16(14, dpi);
  header.setUint16(16, dpi);
  return result;
}

const COMMENT_HEADER = 4;
const LARGEST_COMMENT = 0xffff - 2;

// Makes a file bigger without touching the picture, by adding standard JPG
// comments filled with spaces. Used when the picture is too small to reach the
// minimum KB. One comment holds 64 KB, so a large minimum needs several.
export function padTo(file: Uint8Array, bytes: number): Uint8Array {
  if (file.length >= bytes) return file;
  const afterHeader = 4 + new DataView(file.buffer, file.byteOffset).getUint16(4);
  const comments: number[] = [];
  let added = 0;
  while (file.length + added < bytes) {
    const length = Math.min(LARGEST_COMMENT, Math.max(0, bytes - file.length - added - COMMENT_HEADER));
    comments.push(length);
    added += COMMENT_HEADER + length;
  }

  const result = new Uint8Array(file.length + added).fill(0x20);
  result.set(file.subarray(0, afterHeader));
  let position = afterHeader;
  for (const length of comments) {
    result.set([0xff, 0xfe], position);
    new DataView(result.buffer).setUint16(position + 2, length + 2);
    position += COMMENT_HEADER + length;
  }
  result.set(file.subarray(afterHeader), position);
  return result;
}

export interface JpegFacts {
  width: number;
  height: number;
  baseline: boolean;
  dpi: number | null;
}

// Reads the facts back from the finished file, so our checks test the real
// file and not what we meant to make. Returns null if it is not a JPG.
export function readJpeg(file: Uint8Array): JpegFacts | null {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file.length < 20 || view.getUint16(0) !== 0xffd8) return null;
  const dpi = hasJfifHeader(file) && file[13] === 1 ? view.getUint16(14) : null;

  for (let at = 2; at + 9 < file.length; ) {
    if (file[at] !== 0xff) return null;
    const marker = file[at + 1]!;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return { width: view.getUint16(at + 7), height: view.getUint16(at + 5), baseline: marker === 0xc0, dpi };
    }
    at += 2 + view.getUint16(at + 2);
  }
  return null;
}
