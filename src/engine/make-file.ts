import type { Upload } from "../data/schema";
import { personIn, withNewBackground, type NewBackground } from "./background";
import { checkBackground, checkFace, checkFile, checkInk, checkOriginal, nearHead, type Check } from "./checks";
import { cleanPaper } from "./clean-paper";
import { findFaces, frameFace, type Face } from "./face";
import { fitToSize, type FittedFile, type WhenTooSmall } from "./fit-to-size";
import { loadModel } from "./models";
import { centredArea, fullArea, type Area, type Pixels } from "./pixels";
import { placeOnWhite, resize } from "./resize";

export interface MakeFileOptions {
  // The part of the picture the user selected. Default: around the face for
  // photos, the whole picture for ink on paper.
  area?: Area;
  whenTooSmall?: WhenTooSmall;
  // Only for photos, and only when the user asks for it.
  background?: NewBackground | undefined;
}

export interface MadeFile {
  // Null when there is nothing to make, for example a page with no signature.
  file: FittedFile | null;
  checks: Check[];
}

// The whole engine in one call: picture in, finished file and report out.
export async function makeFile(source: Pixels, upload: Upload, options: MakeFileOptions = {}): Promise<MadeFile> {
  return upload.type === "photo" ? makePhoto(source, upload, options) : makePaper(source, upload, options);
}

// Null when the face model did not load, for example without internet. The tool
// must still work then, so it only leaves out the face checks.
async function facesIn(photo: Pixels): Promise<Face[] | null> {
  const model = await loadModel("face").catch(() => null);
  return model && findFaces(model, photo);
}

// The best frame around the largest face, or null when there is no clear face.
export async function findFrame(source: Pixels, { output, official }: Upload): Promise<Area | null> {
  const faces = (await facesIn(source)) ?? [];
  const largest = faces.sort((a, b) => b.box.width - a.box.width)[0];
  return largest ? frameFace(largest, source, output.pixels, official.rules) : null;
}

async function changeBackground(source: Pixels, area: Area, background: NewBackground): Promise<Pixels> {
  const [face, person] = await Promise.all([loadModel("face"), loadModel("person")]);
  return withNewBackground({ face, person }, source, area, background);
}

// Long hair or a turban at the sides is not a bad background. So before we warn,
// the slower model tells us which parts belong to the person.
async function backgroundChecks(photo: Pixels, rules: string[], face: Face | undefined): Promise<Check[]> {
  if (!face) return checkBackground(photo, rules);
  const isHead = nearHead(face);
  const quick = checkBackground(photo, rules, isHead);
  if (quick[0]?.status !== "warn") return quick;
  const model = await loadModel("person").catch(() => null);
  if (!model) return quick;
  const isPerson = personIn(model, photo);
  return checkBackground(photo, rules, (x, y) => isHead(x, y) || isPerson(x, y));
}

async function makePhoto(source: Pixels, upload: Upload, options: MakeFileOptions): Promise<MadeFile> {
  const { width, height } = upload.output.pixels;
  const { rules } = upload.official;
  const area = options.area ?? (await findFrame(source, upload)) ?? centredArea(source, width, height);
  const original = resize(source, width, height, area);
  const changed = options.background && (await changeBackground(source, area, options.background));
  const draw = (w: number, h: number) => (changed ? resize(changed, w, h) : resize(source, w, h, area));
  const photo = changed ? draw(width, height) : original;
  // A size of the user's own comes without rules, so there is nothing to compare.
  const faces = rules.length > 0 ? await facesIn(photo) : null;
  const file = await fitToSize((w, h) => (w === width ? photo : draw(w, h)), upload.output, {
    fullColour: false,
    whenTooSmall: options.whenTooSmall ?? "pad",
  });
  return {
    file,
    checks: [
      ...checkFile(file.bytes, upload),
      ...(faces ? checkFace(faces, photo, rules) : []),
      ...checkOriginal(original, area),
      // Always a warning: no official document says that this is accepted.
      ...(changed
        ? [{ id: "background-changed", status: "warn" } as const]
        : await backgroundChecks(photo, rules, faces?.[0])),
    ],
  };
}

async function makePaper(source: Pixels, upload: Upload, options: MakeFileOptions): Promise<MadeFile> {
  const { pixels } = upload.output;
  const area = options.area ?? fullArea(source);
  const cleaned = cleanPaper(source, area, upload.type === "thumb");
  if (!cleaned) return { file: null, checks: checkInk(null, upload) };

  const file = await fitToSize((w, h) => placeOnWhite(cleaned.pixels, cleaned.ink, w, h), upload.output, {
    fullColour: true,
    whenTooSmall: options.whenTooSmall ?? "pad",
  });

  // Where the ink was in the original picture, and how large it becomes.
  const scale = area.width / cleaned.pixels.width;
  const inkArea: Area = {
    x: area.x + cleaned.ink.x * scale,
    y: area.y + cleaned.ink.y * scale,
    width: cleaned.ink.width * scale,
    height: cleaned.ink.height * scale,
  };
  const shrink = Math.min(pixels.width / inkArea.width, pixels.height / inkArea.height);
  const finalSize = (length: number) => Math.max(3, Math.round(length * shrink));
  return {
    file,
    checks: [
      ...checkFile(file.bytes, upload),
      ...checkInk(cleaned, upload),
      ...checkOriginal(resize(source, finalSize(inkArea.width), finalSize(inkArea.height), inkArea), inkArea),
    ],
  };
}
