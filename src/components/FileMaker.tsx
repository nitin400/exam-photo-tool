import { useEffect, useRef, useState } from "preact/hooks";
import type { Upload } from "../data/schema";
import {
  findFrameInBackground,
  makeFileInBackground,
  openImage,
  startEngine,
  stopEngine,
  turnRight,
  UnreadableImageError,
  type Area,
  type MadeFile,
  type NewBackground,
  type Pixels,
  type WhenTooSmall,
} from "../engine";
import type { GetText, TextKey } from "../i18n/get-text";
import { CropStep } from "./CropStep";
import { isCustom } from "./custom-size";
import { PictureButton } from "./PictureButton";
import { ResultStep } from "./ResultStep";

type State =
  | { step: "choose"; error?: TextKey }
  // Every new frame gets its own id, so the crop tool starts again with it.
  | { step: "crop"; picture: Pixels; area?: Area | undefined; framed: boolean; id: number }
  // "upload" is the size the file was made for. The user may already type a new one.
  | ({ step: "result"; made: MadeFile; upload: Upload } & Making);

// Everything that decides how the file will look.
interface Making {
  picture: Pixels;
  area: Area;
  version: WhenTooSmall;
  background?: NewBackground | undefined;
}

interface Props {
  // On the custom page, this changes while the user types.
  upload: Upload;
  t: GetText;
  // Moves the page to this file as soon as it appears.
  showAtOnce?: boolean;
  saved: boolean;
  onSaved: () => void;
  next?: Upload["type"] | undefined;
  onNext?: (type: Upload["type"]) => void;
}

const STEPS = ["choose", "crop", "result"] as const;

// What a user must know before taking the picture. The full list is one tap away.
const KEY_RULES = [
  "white-background",
  "light-background",
  "solid-background",
  "look-at-camera",
  "face-75-percent",
  "white-paper",
  "black-ink",
  "black-or-blue-ink",
  "fill-80-percent",
  "in-english",
  "exact-text",
  "not-capitals",
];

const isHeic = ({ name }: File) => /\.hei[cf]$/i.test(name);

function sameShape({ output: { pixels: a } }: Upload, { output: { pixels: b } }: Upload): boolean {
  return Math.abs((a.width * b.height) / (a.height * b.width) - 1) < 0.01;
}

// Takes one file through three steps: choose a picture, crop it, get the result.
export function FileMaker({ upload, t, showAtOnce = false, saved, onSaved, next, onNext }: Props) {
  const [state, setState] = useState<State>({ step: "choose" });
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const isPhoto = upload.type === "photo";
  const { rules } = upload.official;
  const keyRules = rules.filter((rule) => KEY_RULES.includes(rule));

  useEffect(() => {
    startEngine({ photos: isPhoto });
    return () => stopEngine(); // frees the memory that held the picture
  }, []);

  // After each step, bring its title into view and tell screen readers.
  const stayInPlace = useRef(!showAtOnce);
  useEffect(() => {
    if (!stayInPlace.current) {
      title.current?.focus({ preventScroll: true });
      title.current?.closest("section")!.scrollIntoView();
    }
    stayInPlace.current = false;
  }, [state.step]);

  // Counts the tasks. Only the newest one may change the page.
  const task = useRef(0);
  async function whileBusy(work: () => Promise<State>, unreadable: TextKey = "error.unreadable") {
    const mine = ++task.current;
    setBusy(true);
    const result = await work().catch((error: unknown): State => {
      const known = error instanceof UnreadableImageError;
      return { step: "choose", error: known ? unreadable : "error.unknown" };
    });
    if (mine !== task.current) return;
    setState(result);
    setBusy(false);
  }

  const crop = (picture: Pixels, area: Area | null, framed: boolean): State => ({
    step: "crop",
    picture,
    area: area ?? undefined,
    framed,
    id: task.current,
  });

  // For a photo, the frame starts around the face.
  async function select(picture: Pixels): Promise<State> {
    const area = isPhoto ? await findFrameInBackground(picture, upload) : null;
    return crop(picture, area, area !== null);
  }

  const open = (file: File) =>
    whileBusy(
      async () => select(await openImage(file)),
      isHeic(file) ? "error.heic" : "error.unreadable",
    );

  const make = ({ picture, area, version, background }: Making) =>
    whileBusy(async () => {
      const made = await makeFileInBackground(picture, upload, { area, whenTooSmall: version, background });
      return { picture, area, version, background, step: "result", made, upload };
    });

  // New numbers on the custom page: keep the picture and use it again.
  const lastUpload = useRef(upload);
  useEffect(() => {
    const before = lastUpload.current;
    if (before === upload || state.step === "choose") {
      lastUpload.current = upload;
      return;
    }
    const wait = setTimeout(() => {
      lastUpload.current = upload;
      const keepArea = !isPhoto || sameShape(before, upload);
      if (keepArea && state.step === "crop") return;
      stayInPlace.current = !keepArea && state.step === "result"; // the user is still typing
      void (keepArea && state.step === "result" ? make(state) : whileBusy(() => select(state.picture)));
    }, 500);
    return () => clearTimeout(wait);
  }, [upload]);

  const outdated = state.step === "result" && state.upload !== upload;

  return (
    <section class="maker" aria-busy={busy || outdated}>
      <ol class="steps" aria-hidden="true">
        {STEPS.map((step, index) => {
          const now = STEPS.indexOf(state.step);
          return (
            <li key={step} class={index < now ? "past" : index === now ? "now" : ""}>
              <span>{index < now ? "✓" : index + 1}</span>
              {t(`step.${step}`)}
            </li>
          );
        })}
      </ol>
      <h2 ref={title} tabIndex={-1}>
        {state.step === "result"
          ? resultTitle(state.made, t)
          : t(`${state.step}.title`, { file: t(`upload.${upload.type}`) })}
      </h2>

      {state.step === "choose" && (
        <div class="step">
          {state.error && <p class="error" role="alert">{t(state.error)}</p>}
          {rules.includes("three-signatures") && <p><strong>{t("choose.three")}</strong></p>}
          <p>{t(isPhoto ? "choose.photo" : "choose.ink")}</p>
          {keyRules.length > 0 && (
            <ul class="chips">
              {keyRules.map((rule) => <li key={rule}>{t(`rule.${rule}` as TextKey)}</li>)}
            </ul>
          )}
          <div class="actions">
            <PictureButton label={t(busy ? "choose.opening" : "choose.button")} disabled={busy} onPicture={open} />
            <PictureButton label={t("choose.camera")} disabled={busy} onPicture={open} camera />
          </div>
        </div>
      )}

      {state.step === "crop" && (
        <CropStep
          key={state.id}
          picture={state.picture}
          area={state.area}
          shape={isPhoto ? upload.output.pixels : null}
          framed={state.framed}
          face={isCustom(upload) ? null : rules.includes("face-75-percent") ? "large" : "normal"}
          busy={busy}
          t={t}
          onTurn={() => whileBusy(() => select(turnRight(state.picture)))}
          onOther={() => setState({ step: "choose" })}
          onDone={(area) => make({ picture: state.picture, area, version: "pad" })}
        />
      )}

      {state.step === "result" && (
        <ResultStep
          made={state.made}
          upload={state.upload}
          version={state.version}
          background={state.background}
          busy={busy || outdated}
          t={t}
          onVersion={(version) => make({ ...state, version })}
          onBackground={(background) => make({ ...state, background })}
          onAgain={() => setState(crop(state.picture, state.area, false))}
          onOther={() => setState({ step: "choose" })}
          saved={saved}
          onSaved={onSaved}
          next={next}
          onNext={onNext}
        />
      )}

      {rules.length > 0 && (
        <details>
          <summary>{t("tool.rules")}</summary>
          <ul>
            {rules.map((rule) => (
              <li key={rule}>{t(`rule.${rule}` as TextKey)}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function resultTitle({ file, checks }: MadeFile, t: GetText): string {
  if (!file || checks.some(({ status }) => status === "fail")) return t("result.bad");
  return t(checks.some(({ status }) => status === "warn") ? "result.look" : "result.good");
}
