import { describe, expect, it } from "vitest";
import { checkInk } from "../../src/engine/checks";
import { cleanPaper } from "../../src/engine/clean-paper";
import { makeFile } from "../../src/engine/make-file";
import { fullArea, type Pixels } from "../../src/engine/pixels";
import { pixel, status, upload } from "./helpers";
import { BLUE_INK, Ink, paper, signaturePaper, threeSignatures, thumbPaper } from "./samples";
import "./setup";

describe("cleaning paper", () => {
  const clean = (source: Pixels) => cleanPaper(source, fullArea(source), false);

  it("makes shadowed, grainy paper pure white", () => {
    const { pixels } = clean(signaturePaper({ phonePhoto: true }))!;
    let whitePixelCount = 0;
    for (let i = 0; i < pixels.data.length; i += 4) if (pixels.data[i] === 255) whitePixelCount++;
    expect(whitePixelCount / (pixels.data.length / 4)).toBeGreaterThan(0.93);
    // The far corners are paper: one is in the light, one in the shadow.
    expect(pixel(pixels, 5, 5)).toEqual([255, 255, 255]);
    expect(pixel(pixels, pixels.width - 5, pixels.height - 5)).toEqual([255, 255, 255]);
  });

  it("keeps the same ink from a phone photo as from a clean scan", () => {
    const scan = clean(signaturePaper())!;
    const phone = clean(signaturePaper({ phonePhoto: true }))!;
    let both = 0;
    let either = 0;
    for (let i = 0; i < scan.pixels.data.length; i += 4) {
      const [a, b] = [scan.pixels.data[i]! < 128, phone.pixels.data[i]! < 128];
      if (a && b) both++;
      if (a || b) either++;
    }
    expect(both / either).toBeGreaterThan(0.85);
  });

  it("trims to the ink and ignores dust", () => {
    const { ink } = clean(signaturePaper({ phonePhoto: true }))!;
    const wanted = clean(signaturePaper())!.ink;
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(ink[side] - wanted[side]), side).toBeLessThanOrEqual(6);
    }
  });

  it("never recolours ink", async () => {
    const source = signaturePaper({ colour: BLUE_INK, phonePhoto: true });
    const { pixels, colour } = clean(source)!;
    expect(colour).toBe("blue");
    let [blueSum, redSum] = [0, 0];
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (pixels.data[i]! > 100) continue;
      redSum += pixels.data[i]!;
      blueSum += pixels.data[i + 2]!;
    }
    expect(blueSum).toBeGreaterThan(redSum * 2);
    const { checks } = await makeFile(source, upload("sebi", "signature"));
    expect(status(checks, "ink-colour")).toBe("warn");
  });

  it("finds nothing on a blank page, even with shadow and grain", async () => {
    for (const phonePhoto of [false, true]) {
      const blank = paper(new Ink(1300, 700), { phonePhoto });
      const { file, checks } = await makeFile(blank, upload("ssc", "signature"));
      expect(file).toBeNull();
      expect(checks).toEqual([{ id: "ink-found", status: "fail" }]);
    }
  });

  it("keeps a whole thumb impression, with no grey box behind it", () => {
    const source = thumbPaper({ phonePhoto: true });
    const { pixels, ink } = cleanPaper(source, fullArea(source), true)!;
    // The drawn thumb is 420 wide and 560 high, and fades out at its edge.
    expect(ink.width).toBeGreaterThan(420 * 0.97);
    expect(ink.height).toBeGreaterThan(560 * 0.97);
    for (const x of [ink.x + 3, ink.x + ink.width - 4]) {
      for (const y of [ink.y + 3, ink.y + ink.height - 4]) expect(Math.min(...pixel(pixels, x, y))).toBeGreaterThan(250);
    }
  });

  it("notices a table edge inside the selection", () => {
    const edges = (source: Pixels) => status(checkInk(clean(source), upload("sebi", "signature")), "clear-edges");
    expect(edges(signaturePaper({ phonePhoto: true }))).toBe("pass");
    const table = new Ink(1300, 700).signature(200, 180, 850, 330).line([[1290, 0], [1290, 699]], 30);
    expect(edges(paper(table, { phonePhoto: true }))).toBe("warn");
  });

  it("counts UPSC signatures", () => {
    const count = (source: Pixels) => status(checkInk(clean(source), upload("upsc", "signature")), "signature-count");
    expect(count(threeSignatures({ phonePhoto: true }))).toBe("pass");
    expect(count(signaturePaper({ phonePhoto: true }))).toBe("warn");
  });
});
