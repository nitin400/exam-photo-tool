import { useEffect, useState } from "preact/hooks";
import type { Upload } from "../data/schema";
import { ENLARGE, type Check, type MadeFile, type NewBackground, type WhenTooSmall } from "../engine";
import type { GetText } from "../i18n/get-text";
import { isCustom } from "./custom-size";
import { kbText } from "./kb-text";

interface Props {
  made: MadeFile;
  upload: Upload;
  version: WhenTooSmall;
  background: NewBackground | undefined;
  busy: boolean;
  t: GetText;
  onVersion: (version: WhenTooSmall) => void;
  onBackground: (background: NewBackground | undefined) => void;
  onAgain: () => void;
  onOther: () => void;
  saved: boolean;
  onSaved: () => void;
  next: Upload["type"] | undefined;
  onNext: ((type: Upload["type"]) => void) | undefined;
}

function useFileUrl(bytes: Uint8Array | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!bytes) return;
    const created = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }));
    setUrl(created);
    return () => URL.revokeObjectURL(created);
  }, [bytes]);
  return url;
}

export function ResultStep(props: Props) {
  const { made, upload, version, background, busy, t, onVersion, onAgain, onOther, saved, onSaved, next, onNext } = props;
  const { file, checks } = made;
  const url = useFileUrl(file?.bytes);
  const passed = checks.filter(({ status }) => status === "pass");
  const toCheck = checks.filter(({ status }) => status !== "pass");
  // Offered only when the background is a problem and there is a person to keep.
  const isStatus = (id: Check["id"], wanted: Check["status"]) =>
    checks.some((check) => check.id === id && check.status === wanted);
  const offerBackground = background || (isStatus("background", "warn") && isStatus("one-face", "pass"));
  const usable = file && checks.every(({ status }) => status !== "fail");
  const fileName = version === "pad" ? upload.output.fileName : upload.output.fileName.replace(".jpg", "-large.jpg");

  return (
    <div class="step">
      {file && (
        <img class="preview" src={url} alt={t("result.preview")} style={{ width: `${Math.max(280, file.width)}px` }} />
      )}
      {/* Only offer a larger version where the guide calls its pixel size "preferred". */}
      {file && upload.official.pixels && (file.padded || version === "enlarge") && (
        <VersionChoice upload={upload} version={version} t={t} onVersion={onVersion} />
      )}
      {file?.padded && !upload.official.pixels && (
        <p class="muted">{t("result.padded", { min: upload.output.kb.min ?? 0 })}</p>
      )}
      <Report checks={toCheck} file={file} upload={upload} t={t} />
      {offerBackground && <BackgroundChoice {...props} />}
      <div class="actions">
        {/* While a new file is being made, nobody should save the old one. */}
        {usable && busy && <button type="button" class="button" disabled>{t("crop.making")}</button>}
        {usable && !busy && (
          <a class="button" href={url} download={fileName} onClick={onSaved}>
            {t("result.download", { file: fileName })}
          </a>
        )}
        <button type="button" class="button quiet" disabled={busy} onClick={onAgain}>
          {t("result.again")}
        </button>
        <button type="button" class="button quiet" disabled={busy} onClick={onOther}>
          {t("crop.other")}
        </button>
      </div>
      {saved && next && (
        <button type="button" class="button next" onClick={() => onNext?.(next)}>
          {t("result.next", { file: t(`upload.${next}`) })} →
        </button>
      )}
      {saved && !next && <p class="done">✓ {t(isCustom(upload) ? "tool.saved" : "result.allDone")}</p>}
      <Report checks={passed} file={file} upload={upload} t={t} />
      {usable && <p class="muted">{t("result.final")}</p>}
    </div>
  );
}

const ICONS = { pass: "✓", warn: "!", fail: "✕" };

function Report({ checks, file, upload, t }: { checks: Check[]; file: MadeFile["file"]; upload: Upload; t: GetText }) {
  if (checks.length === 0) return null;
  const { official, output } = upload;
  const values = {
    kb: Math.round((file?.bytes.length ?? 0) / 1000),
    allowed: kbText(official.kb, t),
    width: file?.width ?? 0,
    height: file?.height ?? 0,
    officialWidth: output.pixels.width,
    officialHeight: output.pixels.height,
    dpi: output.dpi,
  };
  return (
    <ul class="report">
      {checks.map(({ id, status }) => (
        <li key={id} class={status}>
          <span class="icon" role="img" aria-label={t(`status.${status}`)}>{ICONS[status]}</span>
          <span>
            {t(`check.${id}`, values)}
            {status !== "pass" && (
              <small>{t(id === "file-size" && isCustom(upload) ? "custom.tooBig" : `check.${id}.help`, values)}</small>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Shown only when the official pixels are too few to reach the official KB.
function VersionChoice({ upload, version, t, onVersion }: Pick<Props, "upload" | "version" | "t" | "onVersion">) {
  // Shows the new choice at once, while its file is still being made.
  const [chosen, setChosen] = useState(version);
  const { width, height } = upload.output.pixels;
  const values = {
    pad: { width, height, min: upload.official.kb.min ?? 0 },
    enlarge: { width: width * ENLARGE, height: height * ENLARGE },
  };
  return (
    <fieldset class="versions">
      <legend>{t("version.title")}</legend>
      {(["pad", "enlarge"] as const).map((option) => (
        <label class="choice" key={option}>
          <input
            type="radio"
            name="version"
            checked={option === chosen}
            onChange={() => {
              setChosen(option);
              onVersion(option);
            }}
          />
          <span>
            <strong>{t(`version.${option}`, values[option])}</strong>
            <small>{t(`version.${option}Why`, values[option])}</small>
          </span>
        </label>
      ))}
      <p class="muted">{t("version.untested")}</p>
    </fieldset>
  );
}

// A last resort for photos in front of the wrong wall. We never do this unasked.
function BackgroundChoice({ upload, background, busy, t, onBackground }: Props) {
  const [chosen, setChosen] = useState(background);
  const { rules } = upload.official;
  const allowed: NewBackground = rules.includes("solid-background") ? "blue" : "white";
  return (
    <fieldset class="versions" disabled={busy}>
      <legend>{t("background.title")}</legend>
      <p>
        {t("background.warning")} {rules.includes("matches-live-photo") && t("background.live")}
      </p>
      {([undefined, allowed] as const).map((option) => (
        <label class="choice" key={option}>
          <input
            type="radio"
            name="background"
            checked={option === chosen}
            onChange={() => {
              setChosen(option);
              onBackground(option);
            }}
          />
          <span>
            <strong>{t(`background.${option ?? "original"}`)}</strong>
            <small>{t(option ? "background.changedWhy" : "background.originalWhy")}</small>
          </span>
        </label>
      ))}
      <p class="muted" role="status">{busy && t("background.changing")}</p>
    </fieldset>
  );
}
