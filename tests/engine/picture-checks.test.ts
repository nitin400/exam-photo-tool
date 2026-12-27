import { describe, expect, it } from "vitest";
import { checkBackground, checkOriginal } from "../../src/engine/checks";
import { makeFile } from "../../src/engine/make-file";
import { centredArea, turnRight, type Pixels } from "../../src/engine/pixels";
import { resize } from "../../src/engine/resize";
import { status, upload } from "./helpers";
import { blur, portrait, signaturePaper, threeSignatures } from "./samples";
import "./setup";

const check = (source: Pixels, width: number, height: number) => {
  const area = centredArea(source, width, height);
  return checkOriginal(resize(source, width, height, area), area);
};

describe("picture checks", () => {
  it("warn about blur, but not about sharp pictures", () => {
    const photo = portrait([244, 244, 242]);
    const signature = signaturePaper();
    expect(status(check(photo, 200, 230), "sharpness")).toBe("pass");
    expect(status(check(blur(photo, 11), 200, 230), "sharpness")).toBe("warn");
    expect(status(check(signature, 709, 236), "sharpness")).toBe("pass");
    expect(status(check(blur(signature, 7), 709, 236), "sharpness")).toBe("warn");
  });

  it("ignore blur that disappears when the picture gets smaller", () => {
    expect(status(check(blur(portrait([244, 244, 242]), 3), 200, 230), "sharpness")).toBe("pass");
  });

  it("warn when the original is too small", () => {
    const tiny = resize(signaturePaper(), 260, 140);
    expect(status(check(tiny, 709, 236), "original-size")).toBe("warn");
    expect(status(check(signaturePaper(), 709, 236), "original-size")).toBe("pass");
  });

  it("warn about a sideways signature, but not about three below each other", async () => {
    const check = async (picture: Pixels, exam: string) =>
      (await makeFile(picture, upload(exam, "signature"))).checks.find(({ id }) => id === "not-sideways")?.status;
    expect(await check(signaturePaper(), "ssc")).toBe("pass");
    expect(await check(turnRight(signaturePaper()), "ssc")).toBe("warn");
    expect(await check(threeSignatures(), "upsc")).toBeUndefined();
  });

  it("judge the background by each exam's own rule", () => {
    const onBlue = resize(portrait([70, 120, 190]), 350, 450);
    const onWhite = resize(portrait([244, 244, 242]), 350, 450);
    const background = (photo: Pixels, exam: string) =>
      status(checkBackground(photo, upload(exam, "photo").official.rules), "background");
    expect(["upsc", "sebi", "mpsc"].map((exam) => background(onBlue, exam))).toEqual(["warn", "warn", "pass"]);
    expect(["upsc", "sebi", "mpsc"].map((exam) => background(onWhite, exam))).toEqual(["pass", "pass", "pass"]);
  });
});
