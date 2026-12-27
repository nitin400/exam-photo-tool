interface Props {
  label: string;
  disabled: boolean;
  // Opens the camera directly. Some phones do not offer it in the gallery.
  camera?: boolean;
  onPicture: (file: File) => void;
}

export function PictureButton({ label, disabled, camera = false, onPicture }: Props) {
  return (
    <label class={camera ? "button quiet camera" : "button"}>
      {label}
      <input
        class="visually-hidden"
        type="file"
        accept="image/*"
        {...(camera && { capture: "environment" })}
        disabled={disabled}
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          currentTarget.value = ""; // so the same file can be chosen again
          if (file) onPicture(file);
        }}
      />
    </label>
  );
}
