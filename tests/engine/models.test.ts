import { expect, it } from "vitest";
import { loadModel, type ModelName } from "../../src/engine/models";
import "./setup";

// We run the models with our own small program. These numbers come from OpenCV
// 5.1, a separate program, for the same picture: a simple head and shoulders.
// Each entry is "place in the output: value".
const REFERENCE: Record<ModelName, { side: number; lowest: number; outputs: Record<number, number>[] }> = {
  face: {
    side: 128,
    lowest: -1,
    outputs: [
      { 1169: 1.192, 6542: 1.191, 7370: -2.8, 8755: 122.514, 10440: 2.738, 12646: 15.027, 13486: 22.821, 13521: 12.347, 13911: 14.858, 13994: -3.186 },
      { 53: -4.23, 124: -5.057, 300: -4.542, 384: -5.81, 425: -4.211, 482: -5.33, 706: -6.687, 800: -5.026, 802: -5.569, 864: -37.992 },
    ],
  },
  person: {
    side: 256,
    lowest: 0,
    outputs: [{ 15711: 0.388, 16737: 0.292, 19541: 0.216, 27051: 0.308, 30364: 0.26, 31641: 0.237, 33953: 0.353, 34691: 0.318, 34972: 0.303, 38007: 0.371 }],
  },
};

const colourAt = (u: number, v: number) => {
  if (Math.hypot(u / 0.35, (v - 0.35) / 0.25) < 1) return [0.8, 0.6, 0.5];
  return v > 0.6 && Math.abs(u) < 0.35 + (v - 0.6) * 1.5 ? [0.2, 0.3, 0.5] : [0.9, 0.9, 0.9];
};

it.each(["face", "person"] as const)("the %s model gives the same numbers as OpenCV", async (name) => {
  const { side, lowest, outputs } = REFERENCE[name];
  const input = Float32Array.from({ length: side * side * 3 }, (_, i) => {
    const [x, y] = [Math.floor(i / 3) % side, Math.floor(i / 3 / side)];
    return colourAt((x / side - 0.5) * 2, y / side)[i % 3]! * (1 - lowest) + lowest;
  });
  const results = (await loadModel(name)).run(input);
  expect(results).toHaveLength(outputs.length);
  results.forEach((result, index) => {
    for (const [place, expected] of Object.entries(outputs[index]!)) {
      expect(result[Number(place)], place).toBeCloseTo(expected, 2);
    }
  });
});
