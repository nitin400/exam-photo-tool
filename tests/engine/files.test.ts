import { describe, expect, it } from "vitest";
import { checkFile } from "../../src/engine/checks";
import { safeBytes } from "../../src/engine/fit-to-size";
import { encodeJpeg, padTo, readJpeg, setDpi } from "../../src/engine/jpeg";
import { makeFile } from "../../src/engine/make-file";
import { turnRight, whitePixels } from "../../src/engine/pixels";
import { placeOnWhite, resize } from "../../src/engine/resize";
import { pixel, status, upload } from "./helpers";
import { Ink, paper, portrait, signaturePaper } from "./samples";
import { openJpeg } from "./setup";

describe("resize", () => {
  it("keeps a plain colour exactly the same", () => {
    const source = whitePixels(300, 200);
    for (let i = 0; i < source.data.length; i += 4) source.data.set([120, 60, 200], i);
    const small = resize(source, 37, 41);
    for (let i = 0; i < small.data.length; i += 4) expect([...small.data.slice(i, i + 4)]).toEqual([120, 60, 200, 255]);
  });

  it("uses only the selected area", () => {
    const source = whitePixels(200, 100);
    for (let y = 0; y < 100; y++) for (let x = 100; x < 200; x++) source.data.set([0, 0, 0], (y * 200 + x) * 4);
    expect(pixel(resize(source, 20, 20, { x: 110, y: 0, width: 80, height: 100 }), 10, 10)).toEqual([0, 0, 0]);
    expect(pixel(resize(source, 20, 20, { x: 10, y: 0, width: 80, height: 100 }), 10, 10)).toEqual([255, 255, 255]);
  });

  it("does not stretch what it places on white", () => {
    const ink = paper(new Ink(400, 400).dot(200, 200, 100));
    const placed = placeOnWhite(ink, { x: 100, y: 100, width: 200, height: 200 }, 300, 100);
    const dark = (x: number, y: number) => pixel(placed, x, y)[0]! < 128;
    const across = Array.from({ length: 300 }, (_, x) => dark(x, 50)).filter(Boolean).length;
    const down = Array.from({ length: 100 }, (_, y) => dark(150, y)).filter(Boolean).length;
    expect(Math.abs(across - down)).toBeLessThanOrEqual(1);
  });
});

describe("turning", () => {
  it("moves the top left corner to the top right, and four turns change nothing", () => {
    const source = whitePixels(5, 3);
    source.data.set([10, 20, 30], 0);
    const once = turnRight(source);
    expect([once.width, once.height]).toEqual([3, 5]);
    expect(pixel(once, 2, 0)).toEqual([10, 20, 30]);
    expect(turnRight(turnRight(turnRight(once)))).toEqual(source);
  });
});

describe("JPG files", () => {
  it("padding reaches the size and changes no pixel", async () => {
    const small = await encodeJpeg(resize(signaturePaper(), 140, 60), 100, true);
    expect(small.length).toBeLessThan(10 * 1024);
    const padded = setDpi(padTo(small, 11_000), 200);
    expect(padded.length).toBe(11_000);
    expect(readJpeg(padded)).toEqual({ width: 140, height: 60, baseline: true, dpi: 200 });
    expect((await openJpeg(padded)).data).toEqual((await openJpeg(small)).data);
  });

  it("need several comments to reach a large minimum", async () => {
    const small = await encodeJpeg(resize(signaturePaper(), 140, 60), 100, true);
    for (const bytes of [small.length + 1, 70_000, 65_533 + small.length + 6, 1_500_000]) {
      const padded = padTo(small, bytes);
      expect(padded.length).toBeGreaterThanOrEqual(bytes);
      expect(padded.length).toBeLessThan(bytes + 4);
      expect((await openJpeg(padded)).data).toEqual((await openJpeg(small)).data);
      expect(readJpeg(padded)).toMatchObject({ width: 140, height: 60 });
    }
  });

  it("use finer colour, not padding, when a photo is a little too small", async () => {
    const { file, checks } = await makeFile(portrait([244, 244, 242]), upload("sebi", "photo"));
    expect(file!.padded).toBe(false);
    expect(status(checks, "file-size")).toBe("pass");
  });

  it("stay valid whether 1 KB is 1000 or 1024 bytes", () => {
    expect(safeBytes({ min: 10, max: 20 })).toEqual({ min: 10_240, max: 20_000 });
    expect(safeBytes({ min: null, max: 50 })).toEqual({ min: 0, max: 50_000 });
  });

  it("carry no hidden data such as camera or place", async () => {
    const { file } = await makeFile(portrait([244, 244, 242]), upload("upsc", "photo"));
    const text = Buffer.from(file!.bytes).toString("latin1");
    for (const word of ["Exif", "GPS", "http://ns.adobe.com", "Photoshop"]) expect(text).not.toContain(word);
  });
});

describe("the file checks notice real problems", () => {
  const sebi = upload("sebi", "signature");
  const encoded = (width: number, height: number) => encodeJpeg(resize(signaturePaper(), width, height), 90, true);
  const failed = (file: Uint8Array) =>
    checkFile(file, sebi).filter(({ status }) => status === "fail").map(({ id }) => id);

  it("too few KB", async () => expect(failed(setDpi(await encoded(140, 60), 200))).toEqual(["file-size"]));
  it("too many KB", async () => expect(failed(setDpi(padTo(await encoded(140, 60), 20_300), 200))).toEqual(["file-size"]));
  it("wrong shape", async () => expect(failed(setDpi(padTo(await encoded(200, 60), 11_000), 200))).toEqual(["pixels"]));
  it("wrong DPI", async () => expect(failed(setDpi(padTo(await encoded(140, 60), 11_000), 72))).toEqual(["dpi"]));
  it("not a JPG", () => expect(failed(new TextEncoder().encode("this is not a picture at all"))).toEqual(["format"]));
});
