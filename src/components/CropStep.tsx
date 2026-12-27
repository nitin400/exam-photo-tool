import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Area, Pixels } from "../engine";
import type { GetText } from "../i18n/get-text";

interface Props {
  picture: Pixels;
  // The selection to start with: the earlier one, or a frame around the face.
  area?: Area | undefined;
  // Locks the frame to this shape. Null lets the user pick any shape.
  shape: { width: number; height: number } | null;
  // True when we placed the frame ourselves.
  framed: boolean;
  // The oval that shows where the face goes. "large" is for exams that want the
  // face to fill the photo. Null draws none.
  face: "normal" | "large" | null;
  busy: boolean;
  t: GetText;
  onTurn: () => void;
  onOther: () => void;
  onDone: (area: Area) => void;
}

function toImageUrl({ data, width, height }: Pixels): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pixels = new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height);
  canvas.getContext("2d")!.putImageData(pixels, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("No image"))), "image/jpeg", 0.9);
  });
}

export function CropStep({ picture, area, shape, framed, face, busy, t, onTurn, onOther, onDone }: Props) {
  const image = useRef<HTMLImageElement>(null);
  const cropper = useRef<Cropper | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stopped = false;
    let url = "";
    setReady(false);
    void toImageUrl(picture).then((created) => {
      if (stopped) return URL.revokeObjectURL(created);
      url = created;
      image.current!.src = url;
      cropper.current = new Cropper(image.current!, {
        aspectRatio: shape ? shape.width / shape.height : NaN,
        viewMode: 1, // the frame cannot leave the picture
        dragMode: "move",
        autoCropArea: shape ? 1 : 0.9,
        ...(area && { data: { ...area } }),
        minCropBoxWidth: 24,
        minCropBoxHeight: 24,
        guides: false,
        center: false,
        background: false,
        checkOrientation: false, // openImage already turned the picture
        zoomOnWheel: false, // so the mouse wheel still scrolls the page
        toggleDragModeOnDblclick: false,
        ready: () => setReady(true),
      });
    });
    return () => {
      stopped = true;
      cropper.current?.destroy();
      cropper.current = null;
      URL.revokeObjectURL(url);
    };
  }, [picture]);

  function selectedArea(): Area {
    const { x, y, width, height } = cropper.current!.getData();
    const left = Math.max(0, x);
    const top = Math.max(0, y);
    return {
      x: left,
      y: top,
      width: Math.min(width, picture.width - left),
      height: Math.min(height, picture.height - top),
    };
  }

  function moveWithKeys(event: KeyboardEvent) {
    if (!ready) return;
    const { x, y, width, height } = selectedArea();
    const step = picture.width * 0.02;
    const grow = (by: number) => ({
      x: x - (width * (by - 1)) / 2,
      y: y - (height * (by - 1)) / 2,
      width: width * by,
      height: height * by,
    });
    const next = {
      ArrowLeft: { x: x - step },
      ArrowRight: { x: x + step },
      ArrowUp: { y: y - step },
      ArrowDown: { y: y + step },
      "+": grow(1.05),
      "=": grow(1.05),
      "-": grow(1 / 1.05),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    cropper.current!.setData({ x, y, width, height, ...next });
  }

  return (
    <div class="step">
      <p>{t(framed ? "crop.framed" : !shape ? "crop.ink" : face ? "crop.photo" : "crop.any")}</p>
      <div
        class={`crop ${shape && face ? `crop-face crop-face-${face}` : ""}`}
        role="group"
        tabIndex={0}
        aria-label={t("crop.keys")}
        style={{ aspectRatio: `${picture.width} / ${picture.height}` }}
        onKeyDown={moveWithKeys}
      >
        <img ref={image} alt="" />
      </div>
      <div class="actions">
        <button type="button" class="button" disabled={!ready || busy} onClick={() => onDone(selectedArea())}>
          {t(busy ? "crop.making" : "crop.button")}
        </button>
        <button type="button" class="button quiet" disabled={!ready || busy} onClick={onTurn}>
          {t("crop.turn")}
        </button>
        <button type="button" class="button quiet" disabled={busy} onClick={onOther}>
          {t("crop.other")}
        </button>
      </div>
    </div>
  );
}
