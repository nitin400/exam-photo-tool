import type { Model } from "./models/run-model";
import type { Area, Pixels } from "./pixels";
import { resize } from "./resize";

interface Point {
  x: number;
  y: number;
}

// A face in a picture, in pixels of that picture. The box goes from the
// eyebrows to the chin, without hair, neck and ears.
export interface Face {
  box: Area;
  leftEye: Point; // "left" and "right" as you see them in the picture
  rightEye: Point;
  nose: Point;
  leftEar: Point;
  rightEar: Point;
}

// Facts about the model, from its description by Google.
const INPUT = 128;
const GRIDS = [
  { cells: 16, perCell: 2 },
  { cells: 8, perCell: 6 },
];
const SURE_ABOVE = 0.6;

// The middle of the cell that each of the 896 answers belongs to.
const CENTRES: Point[] = GRIDS.flatMap(({ cells, perCell }) =>
  Array.from({ length: cells * cells * perCell }, (_, i) => {
    const cell = Math.floor(i / perCell);
    return { x: ((cell % cells) + 0.5) / cells, y: (Math.floor(cell / cells) + 0.5) / cells };
  }),
);

function overlap(a: Area, b: Area): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  const shared = width * height;
  return shared / (a.width * a.height + b.width * b.height - shared);
}

// Finds all faces in a picture, the surest one first.
export function findFaces(model: Model, picture: Pixels): Face[] {
  // The model wants a square, so a tall or wide picture gets empty sides.
  const scale = INPUT / Math.max(picture.width, picture.height);
  const width = Math.max(1, Math.round(picture.width * scale));
  const height = Math.max(1, Math.round(picture.height * scale));
  const left = (INPUT - width) >> 1;
  const top = (INPUT - height) >> 1;
  const small = resize(picture, width, height);
  const input = new Float32Array(INPUT * INPUT * 3).fill(-1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < 3; channel++) {
        const value = small.data[(y * width + x) * 4 + channel]!;
        input[((y + top) * INPUT + x + left) * 3 + channel] = value / 127.5 - 1;
      }
    }
  }

  const [places, scores] = model.run(input) as [Float32Array, Float32Array];
  const found = CENTRES.flatMap((centre, i) => {
    const score = 1 / (1 + Math.exp(-scores[i]!));
    if (score < SURE_ABOVE) return [];
    const at = (field: number) => places[i * 16 + field]!;
    // From the model's square back to the picture.
    const point = (field: number): Point => ({
      x: (at(field) + centre.x * INPUT - left) / scale,
      y: (at(field + 1) + centre.y * INPUT - top) / scale,
    });
    const middle = point(0);
    const size = { width: at(2) / scale, height: at(3) / scale };
    const box = { x: middle.x - size.width / 2, y: middle.y - size.height / 2, ...size };
    const face: Face = {
      box,
      leftEye: point(4),
      rightEye: point(6),
      nose: point(8),
      leftEar: point(12),
      rightEar: point(14),
    };
    return [{ score, face }];
  }).sort((a, b) => b.score - a.score);

  // The model reports the same face several times. Keep the surest one.
  const faces: Face[] = [];
  for (const { face } of found) {
    if (faces.every((other) => overlap(other.box, face.box) < 0.3)) faces.push(face);
  }
  return faces;
}

// How far the top of the head is above the box, as a share of the box height.
// Measured on the accepted sample photos in UPSC's instructions.
const HAIR = 0.5;

// How much of the photo the box should cover. UPSC wants the face to cover 75%,
// but does not say how it measures that. So we measured the sample photos in its
// instructions: the box covers 47% and 50% of the accepted ones, and 32% or less
// of the ones that UPSC rejects because the face is too small.
// The other exams only say "passport size", so for them the numbers are ours.
export function faceShare(rules: string[]): { best: number; least: number } {
  return rules.includes("face-75-percent") ? { best: 0.48, least: 0.4 } : { best: 0.21, least: 0.1 };
}

// The best frame around a face, in the shape of the finished photo.
export function frameFace(
  { box }: Face,
  picture: Pixels,
  shape: { width: number; height: number },
  rules: string[],
): Area {
  const ratio = shape.width / shape.height;
  const wanted = Math.sqrt((box.width * box.height) / faceShare(rules).best / ratio);
  const height = Math.min(wanted, picture.height, picture.width / ratio);
  const width = height * ratio;
  const headHeight = box.height * (1 + HAIR);
  // A third of the free space goes above the head, the rest below the chin.
  const above = Math.max(0, height - headHeight) / 3;
  const inside = (value: number, highest: number) => Math.min(Math.max(0, value), highest);
  return {
    x: inside(box.x + box.width / 2 - width / 2, picture.width - width),
    y: inside(box.y - box.height * HAIR - above, picture.height - height),
    width,
    height,
  };
}
