import { describe, expect, it } from "vitest";
import { checkFace, type CheckId } from "../../src/engine/checks";
import { faceShare, findFaces, type Face } from "../../src/engine/face";
import { findFrame, makeFile } from "../../src/engine/make-file";
import { loadModel } from "../../src/engine/models";
import { turnRight, whitePixels, type Pixels } from "../../src/engine/pixels";
import { resize } from "../../src/engine/resize";
import { status, upload } from "./helpers";
import { portrait } from "./samples";
import "./setup";

const sheet = upload("upsc", "photo").official.rules;
const photo = { width: 100, height: 100 } as Pixels;

// Builds a face from the numbers that our face finder gives, in percent of the photo.
function face(x: number, y: number, width: number, height: number, noseBetweenEars = 0.5): Face {
  const level = y + height * 0.3;
  const [leftEar, rightEar] = [{ x, y: level }, { x: x + width, y: level }];
  return {
    box: { x, y, width, height },
    leftEye: { x: x + width * 0.3, y: level },
    rightEye: { x: x + width * 0.7, y: level },
    nose: { x: x + width * noseBetweenEars, y: y + height * 0.55 },
    leftEar,
    rightEar,
  };
}

const problems = (faces: Face[], rules = sheet): CheckId[] =>
  checkFace(faces, photo, rules)
    .filter((check) => check.status !== "pass")
    .map(({ id }) => id);

describe("face check", () => {
  // Measured with our face finder on the sample photos in UPSC's instruction
  // sheet of February 2026, in the same order. The photos are not in this project.
  it.each<[string, Face, CheckId[]]>([
    ["rejected: face covers too little", face(21, 27, 57, 57, 0.48), ["face-size"]],
    ["rejected: face covers too little", face(27, 26, 46, 46), ["face-size"]],
    ["accepted", face(12.5, 32, 73, 64), []],
    ["rejected: looks to the side", face(34, 20, 53, 43, 1.69), ["face-size", "looks-straight"]],
    ["rejected: too small and blurred", face(26, 25, 50, 42, 0.42), ["face-size"]],
    ["rejected: upside down", face(26, 48, 46, 40, 0.75), ["face-size", "looks-straight"]],
    ["rejected: photo is too small", face(44, 42, 13, 12, 0.4), ["face-size"]],
    ["rejected: too close, ears not visible", face(-16, 5, 125, 104), ["whole-head"]],
    ["accepted", face(11.5, 34, 81, 61, 0.45), []],
  ])("agrees with UPSC: %s", (_verdict, sample, expected) => {
    expect(problems([sample])).toEqual(expected);
  });

  it("asks for less where the exam only says passport size", () => {
    const passport = face(27, 26, 46, 46);
    expect(problems([passport], ["light-background"])).toEqual([]);
    expect(problems([face(40, 40, 20, 20)], ["light-background"])).toEqual(["face-size"]);
  });

  it("wants exactly one face", () => {
    expect(problems([])).toEqual(["one-face"]);
    expect(problems([face(5, 30, 40, 40), face(55, 30, 40, 40)])).toEqual(["one-face"]);
  });

  it("notices a face that is not in the middle or is tilted", () => {
    expect(problems([face(0, 30, 45, 45)], [])).toEqual(["whole-head"]);
    const tilted = face(27, 26, 46, 46);
    tilted.rightEye.y += 6;
    expect(problems([tilted], [])).toEqual(["looks-straight"]);
  });
});

describe("frame around the face", () => {
  // A person on the right side of a wide picture, far from the centre.
  const wide = whitePixels(3000, 1600);
  const person = portrait([255, 255, 255], { width: 1200, height: 1600 });
  for (let y = 0; y < 1600; y++) {
    wide.data.set(person.data.subarray(y * 1200 * 4, (y + 1) * 1200 * 4), (y * 3000 + 1750) * 4);
  }

  it.each(["upsc", "sebi", "mpsc"])("gives %s the face size it wants", async (exam) => {
    const wanted = upload(exam, "photo");
    const area = (await findFrame(wide, wanted))!;
    const { width, height } = wanted.output.pixels;
    expect(area.width / area.height).toBeCloseTo(width / height, 5);
    expect(area.x).toBeGreaterThan(1500);
    expect(area.x + area.width).toBeLessThanOrEqual(3000);

    const faces = findFaces(await loadModel("face"), resize(wide, width, height, area));
    expect(faces).toHaveLength(1);
    const share = (faces[0]!.box.width * faces[0]!.box.height) / (width * height);
    expect(Math.abs(share - faceShare(wanted.official.rules).best)).toBeLessThan(0.06);
    expect(checkFace(faces, { width, height } as Pixels, wanted.official.rules).every((c) => c.status === "pass")).toBe(true);
  });

  it("leaves pictures without a face to the user", async () => {
    const empty = whitePixels(800, 600);
    expect(await findFrame(empty, upload("sebi", "photo"))).toBeNull();
    const { checks, file } = await makeFile(empty, upload("sebi", "photo"));
    expect(status(checks, "one-face")).toBe("warn");
    expect(file).not.toBeNull();
  });

  it("warns about a photo that lies on its side", async () => {
    const { checks } = await makeFile(turnRight(person), upload("sebi", "photo"));
    expect(checks.filter(({ id }) => ["one-face", "looks-straight"].includes(id)).some((c) => c.status === "warn")).toBe(true);
  });
});
