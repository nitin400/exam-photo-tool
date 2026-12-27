import { useState } from "preact/hooks";
import type { Upload } from "../data/schema";
import { textGetter, type Texts } from "../i18n/get-text";
import { FileMaker } from "./FileMaker";
import { kbText } from "./kb-text";
import { useReady } from "./use-ready";
import "./tool.css";

type Kind = Upload["type"];

// The whole tool on an exam page: pick a kind of file, then make it.
export function FileTool({ texts, uploads }: { texts: Partial<Texts>; uploads: Upload[] }) {
  const t = textGetter(texts);
  const ready = useReady();
  const [type, setType] = useState<Kind>(uploads[0]!.type);
  const [saved, setSaved] = useState<Kind[]>([]);
  // True after the "Next" button, so the page moves to the next file.
  const [viaNext, setViaNext] = useState(false);
  const upload = uploads.find((entry) => entry.type === type)!;
  const next = uploads.find((entry) => entry.type !== type && !saved.includes(entry.type));

  function choose(kind: Kind, withNext: boolean) {
    setType(kind);
    setViaNext(withNext);
  }

  const sizes = ({ output, official }: Upload) => (
    <>
      <small>{t("tool.size", output.pixels)}</small>
      <small>{kbText(official.kb, t)}</small>
    </>
  );

  return (
    <div class="tool" inert={!ready}>
      {uploads.length > 1 ? (
        <fieldset class="choices">
          <legend>{t("tool.choose")}</legend>
          {uploads.map((option) => (
            <label class="choice" key={option.type}>
              <input
                type="radio"
                name="type"
                checked={option.type === type}
                onChange={() => choose(option.type, false)}
              />
              <span>
                <strong>{t(`upload.${option.type}`)}</strong>
                {sizes(option)}
                {saved.includes(option.type) && <small class="saved">✓ {t("tool.saved")}</small>}
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p class="only-choice">
          <strong>{t(`upload.${type}`)}</strong>
          {sizes(upload)}
        </p>
      )}
      {/* The key gives every kind of file a fresh start and clears the old picture. */}
      <FileMaker
        key={type}
        upload={upload}
        t={t}
        showAtOnce={viaNext}
        saved={saved.includes(type)}
        onSaved={() => setSaved([...new Set([...saved, type])])}
        next={next?.type}
        onNext={(kind) => choose(kind, true)}
      />
    </div>
  );
}
