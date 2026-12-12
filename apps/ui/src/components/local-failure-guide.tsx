import { useTranslation } from "react-i18next";
import { useMediaHandoff } from "@/hooks/use-media-handoff";
import type { Conversion } from "@mediago/shared-common";
import {
  conversionInputs,
  localFailureKind,
  recoveryTarget,
} from "@/pages/task-center/model";
import "./media-failure-guide.css";

type Props = { row: Conversion; onRetry?: () => void; busy?: boolean };
export function LocalFailureGuide(props: Props) {
  return props.row.status === "failed" ? <FailedGuide {...props} /> : null;
}
function FailedGuide({ row, onRetry, busy = false }: Props) {
  const { t } = useTranslation();
  const handoff = useMediaHandoff();
  const kind = localFailureKind(row.error || "");
  const inputs = conversionInputs(row),
    target = recoveryTarget(row),
    blocked = handoff.reason(target, inputs);
  return (
    <div
      className="media-failure-guide local-failure-guide"
      data-testid={`local-failure-${row.id}`}
      data-kind={kind}
    >
      <p>{t(`lf_${kind}`)}</p>
      <div className="media-failure-actions">
        {onRetry && (
          <button
            type="button"
            className="wb-secondary"
            disabled={busy}
            onClick={onRetry}
          >
            {t("tcRetry")}
          </button>
        )}
        <button
          type="button"
          className="wb-secondary"
          disabled={busy || !!blocked}
          title={blocked ? t(blocked) : t("lfAdjustHint")}
          onClick={() => void handoff.send(target, inputs)}
        >
          {t("lfAdjust")}
        </button>
      </div>
      <details>
        <summary>{t("lfDetails")}</summary>
        <pre className="local-failure-detail">
          {row.error || t("tcUnavailable")}
        </pre>
      </details>
    </div>
  );
}
