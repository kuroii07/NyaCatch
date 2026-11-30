import { ExternalLink, Pencil, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { App } from "antd";
import { usePlatform } from "@/hooks/use-platform";
import { validMediaLink } from "@/utils/share-links";
import { mediaFailureGuidance } from "@/utils/media-failure-guide";
import type { MediaParseFailure } from "@/utils/media-parse";
import "./media-failure-guide.css";

export function MediaFailureGuide({
  detail,
  sourceURL,
  failure,
  onRetry,
  onEdit,
  busy = false,
  heading = false,
  retryTestId,
  retryLabel,
}: {
  detail: string;
  sourceURL?: string;
  failure?: MediaParseFailure;
  onRetry?: () => void;
  onEdit?: () => void;
  busy?: boolean;
  heading?: boolean;
  retryTestId?: string;
  retryLabel?: string;
}) {
  const { t } = useTranslation();
  const { shell } = usePlatform();
  const { message } = App.useApp();
  const guidance = mediaFailureGuidance(detail, failure);
  async function openSource() {
    if (!sourceURL || !validMediaLink(sourceURL)) return;
    try {
      await shell.open(sourceURL);
    } catch {
      message.error(t("meOpenFailed"));
    }
  }
  return (
    <div
      className="media-failure-guide"
      data-testid="media-failure-guide"
      data-kind={guidance.kind}
    >
      {heading && <strong>{t(guidance.title)}</strong>}
      <p>{t(guidance.hint)}</p>
      <div className="media-failure-actions">
        {guidance.retry && onRetry && (
          <button
            type="button"
            className="wb-secondary"
            data-testid={retryTestId}
            disabled={busy}
            onClick={onRetry}
          >
            <RotateCcw size={14} aria-hidden="true" />
            {t(retryLabel || guidance.retryLabel)}
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            className="wb-secondary"
            disabled={busy}
            data-testid="media-change-link"
            onClick={onEdit}
          >
            <Pencil size={14} aria-hidden="true" />
            {t("meChangeLink")}
          </button>
        )}
        {sourceURL && validMediaLink(sourceURL) && (
          <button
            type="button"
            className="wb-secondary"
            disabled={busy}
            data-testid="media-open-source"
            onClick={() => void openSource()}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("meOpenSource")}
          </button>
        )}
      </div>
    </div>
  );
}
