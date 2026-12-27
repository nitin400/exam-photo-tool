import { describe, expect, it } from "vitest";
import { NEW_BACKGROUNDS } from "../../src/engine/background";
import { checkBackground, nearHead } from "../../src/engine/checks";
import { findFaces } from "../../src/engine/face";
import { findFrame, makeFile } from "../../src/engine/make-file";
import { loadModel } from "../../src/engine/models";
import type { Pixels } from "../../src/engine/pixels";
import { resize } from "../../src/engine/resize";
import { pixel, status, upload } from "./helpers";
import { portrait } from "./samples";
import { openJpeg } from "./setup";

const size = { width: 1200, height: 1600 };
const problems = (made: Awaited<ReturnType<typeof makeFile>>) =>
  made.checks.filter((check) => check.status !== "pass").map(({ id }) => id);

const far = (a: number[], b: readonly number[]) => Math.max(...a.map((value, i) => Math.abs(value - b[i]!)));

describe("background change", () => {
  it.each([
    ["sebi", "white", [70, 120, 190]],
    ["upsc", "white", [150, 60, 50]],
    ["mpsc", "blue", [60, 110, 70]],
  ] as const)("%s: gives a plain %s background and keeps the face", async (exam, colour, wall) => {
    const source = portrait([...wall], size);
    const wanted = upload(exam, "photo");
    const area = (await findFrame(source, wanted))!;
    const made = await makeFile(source, wanted, { area, background: colour });
    expect(problems(made)).toEqual(["background-changed"]);

    const { width, height } = wanted.output.pixels;
    const photo = await openJpeg(made.file!.bytes);
    expect([photo.width, photo.height]).toEqual([width, height]);
    const newColour = NEW_BACKGROUNDS[colour];
    for (const [x, y] of [[2, 2], [width - 3, 2], [2, Math.round(height * 0.3)], [width - 3, Math.round(height * 0.3)]] as const) {
      expect(far(pixel(photo, x, y), newColour), `${x}, ${y}`).toBeLessThanOrEqual(4);
    }

    // The face is the same as in the original photo.
    const before = resize(source, width, height, area);
    const after = photo;
    let largest = 0;
    for (let y = Math.round(height * 0.4); y < height * 0.65; y += 3) {
      for (let x = Math.round(width * 0.38); x < width * 0.62; x += 3) {
        largest = Math.max(largest, far(average(before, x, y), average(after, x, y)));
      }
    }
    expect(largest).toBeLessThan(14);
  });

  it("happens only when the user asks for it", async () => {
    const made = await makeFile(portrait([70, 120, 190], size), upload("sebi", "photo"));
    expect(problems(made)).toEqual(["background"]);
    const photo = await openJpeg(made.file!.bytes);
    expect(far(pixel(photo, 2, 2), [70, 120, 190])).toBeLessThan(12);
    expect(status(made.checks, "background-changed")).toBeUndefined();
  });
});

describe("background check", () => {
  it.each([
    ["white", [244, 244, 242], []],
    ["red", [150, 60, 50], ["background"]],
  ] as const)("does not mistake wide hair for the wall: %s wall", async (_name, wall, expected) => {
    const source = portrait([...wall], { ...size, wideHair: true });
    const wanted = upload("upsc", "photo");
    const { width, height } = wanted.output.pixels;
    const photo = resize(source, width, height, (await findFrame(source, wanted))!);
    const [face] = findFaces(await loadModel("face"), photo);
    // The quick look alone would warn about both.
    expect(status(checkBackground(photo, wanted.official.rules, nearHead(face!)), "background")).toBe("warn");
    expect(problems(await makeFile(source, wanted)).filter((id) => id.startsWith("background"))).toEqual(expected);
  });
});

// JPG changes single pixels a little, so we compare small groups.
function average(photo: Pixels, x: number, y: number): number[] {
  const sum = [0, 0, 0];
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = 0; dx < 3; dx++) pixel(photo, x + dx, y + dy).forEach((value, i) => (sum[i]! += value / 9));
  }
  return sum;
}
