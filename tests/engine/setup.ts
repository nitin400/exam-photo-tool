// Tests run without a browser, so we hand the compressor its .wasm files.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import decode, { init as initDecoder } from "@jsquash/jpeg/decode.js";
import { init as initEncoder } from "@jsquash/jpeg/encode.js";
import type { Pixels } from "../../src/engine/pixels";

const require = createRequire(import.meta.url);
const load = (path: string) => new WebAssembly.Module(readFileSync(require.resolve(`@jsquash/jpeg/codec/${path}`)));

// The library accepts a loaded module here, but its types do not say so.
type Init = (module: WebAssembly.Module) => Promise<void>;
await (initEncoder as unknown as Init)(load("enc/mozjpeg_enc.wasm"));
await (initDecoder as unknown as Init)(load("dec/mozjpeg_dec.wasm"));

// The website downloads its two models. Here we read them from the disk.
const realFetch = globalThis.fetch;
globalThis.fetch = async (address, ...rest) =>
  String(address).startsWith("file:") ? new Response(readFileSync(new URL(String(address)))) : realFetch(address, ...rest);

globalThis.ImageData ??= class {
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
  ) {}
} as unknown as typeof ImageData;

export const openJpeg = async (bytes: Uint8Array): Promise<Pixels> => decode(bytes.slice().buffer);
