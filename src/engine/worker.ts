import type { Upload } from "../data/schema";
import { encodeJpeg } from "./jpeg";
import { findFrame, makeFile, type MadeFile, type MakeFileOptions } from "./make-file";
import { loadModel } from "./models";
import { whitePixels, type Area, type Pixels } from "./pixels";

// What the page can ask for, and the answer to each.
export interface Tasks {
  // Loads what photos need, so that later everything works without internet.
  prepare: { input: { photos: boolean }; answer: null };
  frame: { input: { source: Pixels; upload: Upload }; answer: Area | null };
  make: { input: { source: Pixels; upload: Upload; options: MakeFileOptions }; answer: MadeFile };
}
export type TaskName = keyof Tasks;

export type WorkerRequest = { [Name in TaskName]: { id: number; task: Name; input: Tasks[Name]["input"] } }[TaskName];
export type WorkerReply = { id: number } & ({ answer: Tasks[TaskName]["answer"] } | { error: string });

async function work({ task, input }: WorkerRequest): Promise<Tasks[TaskName]["answer"]> {
  switch (task) {
    case "prepare":
      // Load the JPG compressor now, with a tiny empty picture, and not at the
      // first real one.
      await encodeJpeg(whitePixels(8, 8), 75, false);
      if (input.photos) {
        await loadModel("face");
        await loadModel("person");
      }
      return null;
    case "frame":
      return findFrame(input.source, input.upload);
    case "make":
      return makeFile(input.source, input.upload, input.options);
  }
}

// Runs apart from the page, so the page never freezes during heavy work.
self.addEventListener("message", async ({ data }: MessageEvent<WorkerRequest>) => {
  const reply = (message: WorkerReply) => self.postMessage(message);
  try {
    reply({ id: data.id, answer: await work(data) });
  } catch (error) {
    reply({ id: data.id, error: error instanceof Error ? error.message : String(error) });
  }
});
