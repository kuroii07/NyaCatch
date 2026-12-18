import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";
import { useListMotion } from "@/hooks/use-list-motion";
import { motionTiming, playMotion, reducedMotion } from "@/lib/motion";
import { UploadCloud, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import "./media-source-controls.css";

export function MediaSourceEmpty({
  title,
  detail,
  onChoose,
  disabled,
  chooseTestId,
}: {
  title: string;
  detail?: string;
  onChoose: () => void;
  disabled?: boolean;
  chooseTestId: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="nc-media-source-empty" data-testid="media-source-empty">
      <span className="nc-media-source-empty__icon" aria-hidden="true">
        <UploadCloud size={26} strokeWidth={1.8} />
      </span>
      <h2>{title}</h2>
      <p>{t("cSourceDropHint")}</p>
      <button
        type="button"
        className="wb-secondary"
        disabled={disabled}
        data-testid={chooseTestId}
        onClick={onChoose}
      >
        {t("cChoose")}
      </button>
      {detail && <small>{detail}</small>}
    </div>
  );
}

/** Removes a staged reference only; each page retains its own guarded update. */
export function SourceRemoveButton({
  onRemove,
  disabled,
  testId,
}: {
  onRemove: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="wb-icon-button nc-source-remove"
      title={t("cRemoveDraft")}
      aria-label={t("cRemoveDraft")}
      data-testid={testId}
      disabled={disabled}
      onClick={onRemove}
    >
      <X size={16} aria-hidden="true" />
    </button>
  );
}

// Probing and switching the active source must not restart the transition.
export function useSourceMotion(hasSources: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const previous = useRef(hasSources);
  useLayoutEffect(() => {
    if (previous.current === hasSources) return;
    previous.current = hasSources;
    const node = host.current;
    if (!node) return;
    const timing = motionTiming(node);
    const animation = playMotion(
      node,
      [
        { opacity: 0.65, transform: "translateY(3px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: timing.fast, easing: timing.out },
      "skip",
    );
    if (!animation) return;
    const preference = reducedMotion();
    const cancel = () => animation.cancel();
    preference.addEventListener("change", cancel);
    return () => {
      preference.removeEventListener("change", cancel);
      cancel();
    };
  }, [hasSources]);
  return host;
}

// Mount the observer with the list, including lists absent in the empty state.
export function MediaSourceList({
  ids,
  context = "",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  ids: readonly string[];
  context?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useListMotion(ref, ids, context);
  return <div {...props} ref={ref} className={className + " nc-list-motion"} />;
}
