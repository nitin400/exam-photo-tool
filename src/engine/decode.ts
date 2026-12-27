import type { Pixels } from "./pixels";

// Larger photos are shrunk to this while opening, so old phones do not run out
// of memory. It is still far more than any exam asks for.
export const LARGEST_SIDE = 2400;

export class UnreadableImageError extends Error {
  override name = "UnreadableImageError";
}

// Opens a picture file. Phones save photos sideways with a "turn me" note
// inside the file. An <img> follows that note in every current browser.
export async function openImage(file: Blob): Promise<Pixels> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode().catch(() => {
      throw new UnreadableImageError("This browser cannot open the picture");
    });
    const scale = Math.min(1, LARGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("This browser cannot draw pictures");
    // See-through parts of a PNG become white instead of black.
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    image.src = "";
    URL.revokeObjectURL(url);
  }
}
