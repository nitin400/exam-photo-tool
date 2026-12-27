import { readModel, type Model } from "./run-model";

// Two small models by Google. They are part of our website, so nothing is
// loaded from another company. See "Library credits" for their licence.
//   face:   finds faces (BlazeFace, short range)
//   person: finds which pixels belong to a person (selfie segmenter)
const FILES = {
  face: new URL("./face.tflite", import.meta.url),
  person: new URL("./person.tflite", import.meta.url),
};
export type ModelName = keyof typeof FILES;

const loaded: Partial<Record<ModelName, Promise<Model>>> = {};

async function download(name: ModelName): Promise<Model> {
  const answer = await fetch(FILES[name]);
  if (!answer.ok) throw new Error(`Could not load the ${name} model`);
  return readModel(await answer.arrayBuffer());
}

export function loadModel(name: ModelName): Promise<Model> {
  return (loaded[name] ??= download(name).catch((error: unknown) => {
    delete loaded[name]; // so the next picture tries again
    throw error;
  }));
}
