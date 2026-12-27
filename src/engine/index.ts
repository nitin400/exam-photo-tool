import type { Upload } from "../data/schema";
import type { MadeFile, MakeFileOptions } from "./make-file";
import type { Area, Pixels } from "./pixels";
import type { TaskName, Tasks, WorkerReply } from "./worker";

// The only file the website needs to import.
export type { NewBackground } from "./background";
export { openImage, UnreadableImageError } from "./decode";
export type { Check, CheckId, CheckStatus } from "./checks";
export type { WhenTooSmall } from "./fit-to-size";
export type { MadeFile, MakeFileOptions } from "./make-file";
export { ENLARGE, turnRight, type Area, type Pixels } from "./pixels";

let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, { resolve: (answer: never) => void; reject: (error: Error) => void }>();

function startWorker(): Worker {
  const started = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  started.addEventListener("message", ({ data }: MessageEvent<WorkerReply>) => {
    const request = waiting.get(data.id);
    waiting.delete(data.id);
    if ("error" in data) request?.reject(new Error(data.error));
    else request?.resolve(data.answer as never);
  });
  started.addEventListener("error", () => {
    stopEngine(new Error("The image engine could not start"));
  });
  return started;
}

function ask<Name extends TaskName>(task: Name, input: Tasks[Name]["input"]): Promise<Tasks[Name]["answer"]> {
  worker ??= startWorker();
  const id = ++lastId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker!.postMessage({ id, task, input });
  });
}

// The browser cannot send its own ImageData object to the worker in one piece.
const plain = ({ data, width, height }: Pixels): Pixels => ({ data, width, height });

// Loads everything the engine needs. After that, the tool works without internet.
export function startEngine({ photos = false } = {}): void {
  // If this fails, the first real picture reports the problem.
  ask("prepare", { photos }).catch(() => {});
}

// Finds the best frame around the face. Null means: let the user do it. On slow
// internet the user should not have to wait for this.
export function findFrameInBackground(source: Pixels, upload: Upload, longest = 4000): Promise<Area | null> {
  const tooSlow = new Promise<null>((resolve) => setTimeout(resolve, longest, null));
  const found = ask("frame", { source: plain(source), upload }).catch(() => null);
  return Promise.race([found, tooSlow]);
}

export function makeFileInBackground(
  source: Pixels,
  upload: Upload,
  options: MakeFileOptions = {},
): Promise<MadeFile> {
  return ask("make", { source: plain(source), upload, options });
}

// Stops all work and frees the memory that held the user's pictures.
export function stopEngine(reason = new Error("Stopped")): void {
  worker?.terminate();
  worker = null;
  for (const { reject } of waiting.values()) reject(reason);
  waiting.clear();
}
