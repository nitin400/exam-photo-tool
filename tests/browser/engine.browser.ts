import { expect, test } from "@playwright/test";
import { readExams } from "../../scripts/spec-sources.ts";

const sebi = readExams().find(({ id }) => id === "sebi")!;
const upload = (type: string) => sebi.uploads.find((entry) => entry.type === type)!;

// Files that the development server hands to the page under test.
const ENGINE = "/src/engine/index.ts";
const SAMPLES = "/tests/engine/samples.ts";
type Engine = typeof import("../../src/engine/index");
type Samples = typeof import("../engine/samples");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

for (const type of ["photo", "signature"] as const) {
  test(`makes a SEBI ${type} in the background and sends nothing out`, async ({ page, baseURL }) => {
    const outside: string[] = [];
    const sent: string[] = [];
    page.on("request", (request) => {
      if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(baseURL!)) outside.push(request.url());
      if (request.method() !== "GET") sent.push(request.url());
    });

    const result = await page.evaluate(
      async ({ engine, samples, upload }) => {
        const { makeFileInBackground, openImage }: Engine = await import(engine);
        const { portrait, signaturePaper }: Samples = await import(samples);
        const drawn = upload.type === "photo" ? portrait([244, 244, 242]) : signaturePaper({ phonePhoto: true });

        // Save it like a phone would, then open it like a user would.
        const canvas = new OffscreenCanvas(drawn.width, drawn.height);
        canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(drawn.data), drawn.width), 0, 0);
        const source = await openImage(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 }));

        // Drawing the sample keeps the page busy for a moment. Let that end first.
        await new Promise((done) => setTimeout(done, 1000));

        // If the page froze, this clock would stop for a long time.
        let longestPause = 0;
        let last = performance.now();
        const clock = setInterval(() => {
          longestPause = Math.max(longestPause, performance.now() - last);
          last = performance.now();
        }, 10);
        const { file, checks } = await makeFileInBackground(source, upload);
        clearInterval(clock);

        const opened = await createImageBitmap(new Blob([file!.bytes.slice()], { type: "image/jpeg" }));
        return {
          size: [opened.width, opened.height],
          bytes: file!.bytes.length,
          problems: checks.filter(({ status }) => status !== "pass"),
          longestPause,
        };
      },
      { engine: ENGINE, samples: SAMPLES, upload: upload(type) },
    );

    const { pixels, kb } = upload(type).output;
    expect(result.size).toEqual([pixels.width, pixels.height]);
    expect(result.bytes).toBeGreaterThanOrEqual(kb.min! * 1024);
    expect(result.bytes).toBeLessThanOrEqual(kb.max * 1000);
    expect(result.problems).toEqual([]);
    expect(result.longestPause).toBeLessThan(150);
    expect(outside).toEqual([]);
    expect(sent).toEqual([]);
  });
}

test("opens sideways phone photos the right way up", async ({ page }) => {
  const size = await page.evaluate(async (engine) => {
    const { openImage }: Engine = await import(engine);
    const canvas = new OffscreenCanvas(300, 200);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0, 0, 300, 200);
    context.fillStyle = "red";
    context.fillRect(0, 0, 60, 200); // the left edge is red
    const plain = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg" })).arrayBuffer());

    // An Exif note that says "turn this picture 90 degrees clockwise".
    const exif = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1];
    exif.push(1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0);
    const turned = new Blob([plain.slice(0, 2), new Uint8Array(exif), plain.slice(2)], { type: "image/jpeg" });

    const { width, height, data } = await openImage(turned);
    const colour = (x: number, y: number) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3)];
    return { width, height, top: colour(100, 20), bottom: colour(100, 280) };
  }, ENGINE);
  expect([size.width, size.height]).toEqual([200, 300]);
  // The left edge of the sideways picture is the top of the real one.
  expect(size.top[0]! - size.top[1]!).toBeGreaterThan(200);
  expect(Math.min(...size.bottom)).toBeGreaterThan(245);
});

test("shrinks huge photos and puts see-through pictures on white", async ({ page }) => {
  const result = await page.evaluate(async (engine) => {
    const { openImage }: Engine = await import(engine);
    const empty = new OffscreenCanvas(6000, 4000);
    empty.getContext("2d");
    const { width, height, data } = await openImage(await empty.convertToBlob());
    return { width, height, colour: [...data.slice(0, 4)] };
  }, ENGINE);
  expect(result).toEqual({ width: 2400, height: 1600, colour: [255, 255, 255, 255] });
});

test("gives clear errors for files that are not pictures, and when stopped", async ({ page }) => {
  const errors = await page.evaluate(
    async ({ engine, samples, upload }) => {
      const { makeFileInBackground, openImage, stopEngine }: Engine = await import(engine);
      const { signaturePaper }: Samples = await import(samples);
      const caught = (work: Promise<unknown>) =>
        work.then(() => "no error", (error: Error) => `${error.name}: ${error.message}`);
      const notPicture = await caught(openImage(new Blob(["hello"], { type: "image/jpeg" })));
      const running = caught(makeFileInBackground(signaturePaper(), upload));
      stopEngine();
      const stopped = await running;
      // The engine must work again after it was stopped.
      const again = await caught(makeFileInBackground(signaturePaper(), upload));
      return { notPicture, stopped, again };
    },
    { engine: ENGINE, samples: SAMPLES, upload: upload("signature") },
  );
  expect(errors).toEqual({
    notPicture: "UnreadableImageError: This browser cannot open the picture",
    stopped: "Error: Stopped",
    again: "no error",
  });
});
