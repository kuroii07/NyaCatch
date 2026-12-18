import { SlidersHorizontal } from "lucide-react";

export function MediaSettingsHeading({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div className="cvt-settings-heading">
      <div>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
      <SlidersHorizontal size={17} aria-hidden="true" />
    </div>
  );
}
