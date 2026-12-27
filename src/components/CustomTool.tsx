import { useMemo, useRef, useState } from "preact/hooks";
import type { Upload } from "../data/schema";
import { textGetter, type Texts } from "../i18n/get-text";
import { customUpload, inUnit, type CustomSize, type CustomType, type Unit } from "./custom-size";
import { FileMaker } from "./FileMaker";
import { kbText } from "./kb-text";
import { useReady } from "./use-ready";
import "./tool.css";

const START: Record<CustomType, CustomSize> = {
  photo: { type: "photo", minKb: "20", maxKb: "50", unit: "ratio", width: "3.5", height: "4.5" },
  signature: { type: "signature", minKb: "10", maxKb: "20", unit: "ratio", width: "3", height: "1" },
};
const TYPES = ["photo", "signature"] as const;
const UNITS: Unit[] = ["ratio", "pixels", "cm"];
const COMMON_RATIOS = {
  photo: [["3.5", "4.5"], ["1", "1"], ["3", "4"]],
  signature: [["3", "1"], ["2", "1"], ["7", "3"]],
} as const;

// The same tool as on the exam pages, with numbers from the user.
export function CustomTool({ texts }: { texts: Partial<Texts> }) {
  const t = textGetter(texts);
  const ready = useReady();
  const [type, setType] = useState<CustomType>("photo");
  const [sizes, setSizes] = useState(START);
  const [saved, setSaved] = useState(false);
  const size = sizes[type];
  const result = useMemo(() => customUpload(size), [size]);

  // While the numbers are half typed, the tool keeps the last good size.
  const good = useRef<Upload | null>(null);
  if ("upload" in result && JSON.stringify(result.upload) !== JSON.stringify(good.current)) {
    good.current = result.upload;
  }
  const upload = good.current!;
  const { pixels } = upload.output;

  function change(part: Partial<CustomSize>) {
    setSizes({ ...sizes, [type]: { ...size, ...part } });
    setSaved(false);
  }

  const field = (name: "minKb" | "maxKb" | "width" | "height", label: string) => (
    <label class="field">
      <span>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        autocomplete="off"
        maxLength={6}
        value={size[name]}
        onInput={({ currentTarget }) => change({ [name]: currentTarget.value })}
      />
    </label>
  );

  return (
    <div class="tool" inert={!ready}>
      <fieldset class="choices">
        <legend class="visually-hidden">{t("tool.choose")}</legend>
        {TYPES.map((option) => (
          <label class="choice" key={option}>
            <input
              type="radio"
              name="type"
              checked={option === type}
              onChange={() => {
                setType(option);
                setSaved(false);
              }}
            />
            <span><strong>{t(`upload.${option}`)}</strong></span>
          </label>
        ))}
      </fieldset>

      <div class="sizes">
        <fieldset>
          <legend>{t("custom.kb")}</legend>
          <div class="fields">
            {field("minKb", t("custom.min"))}
            <span aria-hidden="true">–</span>
            {field("maxKb", t("custom.max"))}
          </div>
        </fieldset>

        <fieldset>
          <legend>{t("custom.shape")}</legend>
          <div class="segments">
            {UNITS.map((unit) => (
              <label key={unit}>
                <input
                  type="radio"
                  name="unit"
                  checked={unit === size.unit}
                  onChange={() => change(inUnit(size, unit, pixels))}
                />
                <span>{t(`custom.${unit}`)}</span>
              </label>
            ))}
          </div>
          <div class="fields">
            {field("width", t("custom.width"))}
            <span aria-hidden="true">{size.unit === "ratio" ? ":" : "×"}</span>
            {field("height", t("custom.height"))}
          </div>
          {size.unit === "ratio" && (
            <div class="common">
              {COMMON_RATIOS[type].map(([width, height]) => (
                <button type="button" key={width} onClick={() => change({ width, height })}>
                  {width} : {height}
                </button>
              ))}
            </div>
          )}
        </fieldset>

        <div class="outcome" role="status">
          {"upload" in result ? (
            <>
              <Shape {...pixels} />
              <p>
                <strong>{t("tool.size", pixels)}</strong>
                <span>JPG, {kbText(upload.official.kb, t)}</span>
              </p>
            </>
          ) : (
            <p class="error">{t(result.problem)}</p>
          )}
        </div>
      </div>

      {/* Hidden, not removed: the user's picture must survive a half typed number. */}
      <div hidden={!("upload" in result)}>
        <FileMaker key={type} upload={upload} t={t} saved={saved} onSaved={() => setSaved(true)} />
      </div>
    </div>
  );
}

// A small drawing of the shape. It grows and shrinks with the numbers.
function Shape({ width, height }: { width: number; height: number }) {
  const scale = 52 / Math.max(width, height);
  const [w, h] = [Math.max(4, width * scale), Math.max(4, height * scale)];
  return (
    <svg class="shape" viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
      <rect x={30 - w / 2} y={30 - h / 2} width={w} height={h} rx="3" />
    </svg>
  );
}
