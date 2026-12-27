import { findFaces, type Face } from "./face";
import type { Model } from "./models/run-model";
import { whitePixels, type Area, type Pixels } from "./pixels";
import { resize } from "./resize";

export const NEW_BACKGROUNDS = {
  white: [255, 255, 255],
  blue: [70, 130, 200],
} as const;
export type NewBackground = keyof typeof NEW_BACKGROUNDS;

// The model sees a square of this size and answers with one number per pixel:
// 0 for background, 1 for person.
const INPUT = 256;

// Good hair edges need some room, even when the finished photo is tiny.
const WORK_HEIGHT = 900;

type Layer = Float32Array;

// The average of a square around every pixel. Its cost does not depend on the
// size of the square, because it only adds what enters and removes what leaves.
function average(source: Layer, width: number, height: number, radius: number): Layer {
  let current = source;
  for (const sideways of [true, false]) {
    const next = new Float32Array(source.length);
    const [lines, length] = sideways ? [height, width] : [width, height];
    const step = sideways ? 1 : width;
    for (let line = 0; line < lines; line++) {
      const start = sideways ? line * width : line;
      let sum = 0;
      let cells = 0;
      for (let i = 0; i < Math.min(radius, length); i++) {
        sum += current[start + i * step]!;
        cells++;
      }
      for (let i = 0; i < length; i++) {
        if (i + radius < length) {
          sum += current[start + (i + radius) * step]!;
          cells++;
        }
        if (i - radius - 1 >= 0) {
          sum -= current[start + (i - radius - 1) * step]!;
          cells--;
        }
        next[start + i * step] = sum / cells;
      }
    }
    current = next;
  }
  return current;
}

const mix = (a: Layer, b: Layer, work: (a: number, b: number) => number): Layer => a.map((value, i) => work(value, b[i]!));

// Moves the soft edge of the mask onto the real edges in the photo, such as hair.
// This is a "guided filter": inside every small square it looks for the mix of
// red, green and blue that explains the mask best.
function followPhoto(mask: Layer, photo: Layer[], width: number, height: number, radius: number, smooth: number): Layer {
  const mean = (layer: Layer) => average(layer, width, height, radius);
  const times = (a: Layer, b: Layer) => mix(a, b, (x, y) => x * y);
  const [r, g, b] = photo as [Layer, Layer, Layer];
  const [mr, mg, mb, mm] = [mean(r), mean(g), mean(b), mean(mask)];
  const spread = (x: Layer, y: Layer, mx: Layer, my: Layer) => {
    const both = mean(times(x, y));
    return both.map((value, i) => value - mx[i]! * my[i]!);
  };
  const [rr, rg, rb] = [spread(r, r, mr, mr), spread(r, g, mr, mg), spread(r, b, mr, mb)];
  const [gg, gb, bb] = [spread(g, g, mg, mg), spread(g, b, mg, mb), spread(b, b, mb, mb)];
  const [cr, cg, cb] = [spread(r, mask, mr, mm), spread(g, mask, mg, mm), spread(b, mask, mb, mm)];

  const share = [r, g, b].map(() => new Float32Array(mask.length)) as [Layer, Layer, Layer];
  const rest = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    // Solves three equations with three unknowns, the usual way.
    const [a, d, f] = [rr[i]! + smooth, gg[i]! + smooth, bb[i]! + smooth];
    const [e, c, h] = [rg[i]!, rb[i]!, gb[i]!];
    const [aa, ab, ac] = [d * f - h * h, c * h - e * f, e * h - c * d];
    const [dd, dh, ff] = [a * f - c * c, c * e - a * h, a * d - e * e];
    const size = a * aa + e * ab + c * ac;
    share[0][i] = (aa * cr[i]! + ab * cg[i]! + ac * cb[i]!) / size;
    share[1][i] = (ab * cr[i]! + dd * cg[i]! + dh * cb[i]!) / size;
    share[2][i] = (ac * cr[i]! + dh * cg[i]! + ff * cb[i]!) / size;
    rest[i] = mm[i]! - share[0][i]! * mr[i]! - share[1][i]! * mg[i]! - share[2][i]! * mb[i]!;
  }
  const [sr, sg, sb, rests] = [mean(share[0]), mean(share[1]), mean(share[2]), mean(rest)];
  return rests.map((value, i) => value + sr[i]! * r[i]! + sg[i]! * g[i]! + sb[i]! * b[i]!);
}

// The model was made for pictures with some room around the person. In a tight
// photo it loses the ears, so we first add a border that repeats the edge.
const BORDER = 0.25;

function addBorder(photo: Pixels): Pixels {
  const side = Math.round(photo.width * BORDER);
  const top = Math.round(photo.height * BORDER);
  const result = whitePixels(photo.width + 2 * side, photo.height + top);
  for (let y = 0; y < result.height; y++) {
    const fromY = Math.max(0, y - top);
    for (let x = 0; x < result.width; x++) {
      const fromX = Math.min(photo.width - 1, Math.max(0, x - side));
      const from = (fromY * photo.width + fromX) * 4;
      result.data.set(photo.data.subarray(from, from + 4), (y * result.width + x) * 4);
    }
  }
  return result;
}

function askModel(model: Model, photo: Pixels): Pixels {
  const small = resize(photo, INPUT, INPUT);
  const input = new Float32Array(INPUT * INPUT * 3);
  for (let i = 0; i < INPUT * INPUT; i++) {
    for (let channel = 0; channel < 3; channel++) input[i * 3 + channel] = small.data[i * 4 + channel]! / 255;
  }
  const [person] = model.run(input) as [Float32Array];
  const answer = whitePixels(INPUT, INPUT);
  for (let i = 0; i < person.length; i++) answer.data.fill(person[i]! * 255, i * 4, i * 4 + 3);
  return answer;
}

// We know where the face and the ears are, so they are never background.
function keepFaceAndEars(mask: Float32Array, width: number, { box, leftEar, rightEar }: Face) {
  const ear = { width: box.width * 0.07, height: box.height * 0.13 };
  const shapes = [
    { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width * 0.4, height: box.height * 0.45 },
    { ...leftEar, ...ear },
    { ...rightEar, ...ear },
  ];
  for (let i = 0; i < mask.length; i++) {
    const x = i % width;
    const y = Math.floor(i / width);
    if (shapes.some((shape) => Math.hypot((x - shape.x) / shape.width, (y - shape.y) / shape.height) < 1)) mask[i] = 1;
  }
}

// How much of every pixel belongs to the person, from 0 to 1.
export function findPerson(model: Model, photo: Pixels, face: Face | undefined): Float32Array {
  const { width, height } = photo;
  const roomy = addBorder(photo);
  const answer = askModel(model, roomy);
  const across = INPUT / roomy.width;
  const down = INPUT / roomy.height;
  const rough = resize(answer, width, height, {
    x: Math.round(width * BORDER) * across,
    y: Math.round(height * BORDER) * down,
    width: width * across,
    height: height * down,
  });
  const mask = new Float32Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = rough.data[i * 4]! / 255;
  if (face) keepFaceAndEars(mask, width, face);
  const layers = [0, 1, 2].map((channel) => {
    const layer = new Float32Array(width * height);
    for (let i = 0; i < layer.length; i++) layer[i] = photo.data[i * 4 + channel]! / 255;
    return layer;
  });
  const fine = followPhoto(mask, layers, width, height, Math.max(2, Math.round(height / 60)), 1e-4);
  // Far from the edge the model is sure, and there we do not listen to the photo.
  // Weak traces of the old background go, because they look like dirt on white.
  const nearby = average(mask, width, height, Math.max(2, Math.round(height / 45)));
  return fine.map((value, i) => {
    if (nearby[i]! < 0.12) return 0;
    if (nearby[i]! > 0.97) return 1;
    const sure = Math.min(value, mask[i]! * 1.6);
    return Math.min(1, Math.max(0, (sure - 0.3) / 0.5));
  });
}

// Where the person is, with a little room around the hair. Quick, because a small
// copy of the photo is enough for this.
export function personIn(model: Model, photo: Pixels): (x: number, y: number) => boolean {
  const height = Math.min(photo.height, 300);
  const width = Math.max(1, Math.round((height * photo.width) / photo.height));
  const person = findPerson(model, resize(photo, width, height), undefined);
  const around = average(person, width, height, Math.round(height / 60));
  return (x, y) => {
    const across = Math.min(width - 1, Math.floor((x * width) / photo.width));
    return around[Math.min(height - 1, Math.floor((y * height) / photo.height)) * width + across]! > 0.02;
  };
}

// Puts the person on a new background. The colour of the old background shines
// through at the hair, so we take it out there first.
export function changeBackground(photo: Pixels, person: Float32Array, background: NewBackground): Pixels {
  const { width, height, data } = photo;
  const radius = Math.max(3, Math.round(height / 25));
  const empty = person.map((share) => (share < 0.02 ? 1 : 0));
  const howEmpty = average(empty, width, height, radius);
  const result = whitePixels(width, height);
  for (let channel = 0; channel < 3; channel++) {
    const old = average(empty.map((share, i) => share * data[i * 4 + channel]!), width, height, radius);
    const colour = NEW_BACKGROUNDS[background][channel]!;
    for (let i = 0; i < person.length; i++) {
      const share = person[i]!;
      const seen = data[i * 4 + channel]!;
      let own = seen;
      if (share > 0.02 && share < 0.98 && howEmpty[i]! > 0.01) {
        const behind = old[i]! / howEmpty[i]!;
        own = Math.min(255, Math.max(0, (seen - (1 - share) * behind) / share));
      }
      result.data[i * 4 + channel] = own * share + colour * (1 - share);
    }
  }
  return result;
}

// Cuts the selected part out and changes its background.
export function withNewBackground(
  models: { face: Model; person: Model },
  source: Pixels,
  area: Area,
  background: NewBackground,
): Pixels {
  const height = Math.min(WORK_HEIGHT, Math.max(1, Math.round(area.height)));
  const width = Math.max(1, Math.round((height * area.width) / area.height));
  const photo = resize(source, width, height, area);
  return changeBackground(photo, findPerson(models.person, photo, findFaces(models.face, photo)[0]), background);
}
