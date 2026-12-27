import "./engine/setup";
import { describe, expect, it } from "vitest";
import { customUpload, inUnit, type CustomSize } from "../src/components/custom-size";
import { readJpeg } from "../src/engine/jpeg";
import { makeFile } from "../src/engine/make-file";
import { portrait, signaturePaper } from "./engine/samples";

const photo: CustomSize = { type: "photo", minKb: "20", maxKb: "50", unit: "ratio", width: "3.5", height: "4.5" };
const signature: CustomSize = { ...photo, type: "signature", minKb: "10", maxKb: "20", width: "3", height: "1" };

function upload(size: CustomSize) {
  const result = customUpload(size);
  if (!("upload" in result)) throw new Error(result.problem);
  return result.upload;
}
const pixels = (part: Partial<CustomSize>) => {
  const { width, height } = upload({ ...photo, ...part }).output.pixels;
  return [width, height];
};
const problem = (part: Partial<CustomSize>) => {
  const result = customUpload({ ...photo, ...part });
  return "problem" in result ? result.problem : null;
};

describe("a custom size", () => {
  it("uses pixels as typed", () => {
    expect(pixels({ unit: "pixels", width: "200", height: "230" })).toEqual([200, 230]);
  });

  it("turns centimetres into pixels at 300 DPI", () => {
    expect(pixels({ unit: "cm", width: "3.5", height: "4.5" })).toEqual([413, 531]);
    expect(pixels({ unit: "cm", width: "3,5", height: "4,5" })).toEqual([413, 531]);
  });

  it("keeps the ratio, and uses more pixels when more KB are allowed", () => {
    const sizes = ["10", "50", "200", "5000"].map((maxKb) => pixels({ minKb: "", maxKb }));
    for (const [width, height] of sizes) expect(width! / height!).toBeCloseTo(3.5 / 4.5, 1);
    expect(sizes.map(([width]) => width)).toEqual([...sizes].map(([width]) => width).sort((a, b) => a! - b!));
    expect(Math.max(...sizes.flat() as number[])).toBe(2000);
    expect(pixels({ width: "1", height: "10", maxKb: "5", minKb: "" }).every((side) => side >= 20)).toBe(true);
  });

  it("explains numbers that cannot work", () => {
    for (const maxKb of ["", "0", "4", "5001", "abc", "-20"]) expect(problem({ maxKb }), maxKb).toBe("custom.badKb");
    for (const minKb of ["0", "x", "-1"]) expect(problem({ minKb }), minKb).toBe("custom.badKb");
    for (const minKb of ["50", "60", "49"]) expect(problem({ minKb }), minKb).toBe("custom.badGap");
    for (const width of ["", "0", "0.4", "46", "abc"]) expect(problem({ width }), width).toBe("custom.badRatio");
    for (const width of ["", "19", "3001", "1e9"]) {
      expect(problem({ unit: "pixels", width, height: "200" }), width).toBe("custom.badPixels");
    }
    expect(problem({ unit: "cm", width: "0.1", height: "4" })).toBe("custom.badPixels");
    expect(problem({ minKb: "" })).toBeNull();
  });

  it("brings the numbers along when the unit changes", () => {
    const inPixels = { ...photo, ...inUnit(photo, "pixels", { width: 312, height: 401 }) };
    expect(inPixels).toMatchObject({ unit: "pixels", width: "312", height: "401" });
    expect(inUnit(inPixels, "cm", { width: 312, height: 401 })).toEqual({ unit: "cm", width: "2.6", height: "3.4" });
    expect(inUnit(photo, "cm", { width: 312, height: 401 })).toEqual({ unit: "cm" });
  });
});

describe("the file for a custom size", () => {
  const cases: [string, CustomSize][] = [
    ["the first numbers for a photo", photo],
    ["the first numbers for a signature", signature],
    ["only a maximum", { ...photo, minKb: "", maxKb: "15" }],
    ["a very narrow KB range", { ...photo, minKb: "95", maxKb: "100" }],
    ["a narrow KB range for a signature", { ...signature, minKb: "19", maxKb: "20" }],
    ["a tiny photo with many KB", { ...photo, unit: "pixels", width: "100", height: "120", minKb: "300", maxKb: "400" }],
    ["a wide shape", { ...photo, width: "8", height: "1" }],
  ];
  it.each(cases)("fits: %s", async (_name, size) => {
    const wanted = upload(size);
    const source = size.type === "photo" ? portrait([244, 244, 242]) : signaturePaper({ phonePhoto: true });
    const { file, checks } = await makeFile(source, wanted);
    const { min, max } = wanted.official.kb;
    expect(file!.bytes.length).toBeGreaterThanOrEqual((min ?? 0) * 1024);
    expect(file!.bytes.length).toBeLessThanOrEqual(max * 1000);
    expect(readJpeg(file!.bytes)).toMatchObject({ ...wanted.output.pixels, dpi: 300, baseline: true });
    expect(checks.filter(({ status }) => status === "fail")).toEqual([]);
    // We know no rules for this file, so we must not judge the face or the wall.
    expect(checks.map(({ id }) => id)).not.toContain("one-face");
    expect(checks.map(({ id }) => id)).not.toContain("background");
  });
});
