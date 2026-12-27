import { encodeJpeg } from "../../src/engine/jpeg";
import type { Pixels } from "../../src/engine/pixels";
import "../engine/setup";

// Turns a drawn test picture into a file for the "Choose a picture" button.
export async function asFile(picture: Pixels, name = "IMG_2041.jpg") {
  return { name, mimeType: "image/jpeg", buffer: Buffer.from(await encodeJpeg(picture, 90, true)) };
}
