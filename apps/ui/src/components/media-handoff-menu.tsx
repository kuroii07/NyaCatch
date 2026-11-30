import { useEffect, useId, useState } from "react";
import { Dropdown } from "antd";
import type { LocalFileCheck } from "@mediago/shared-common";
import {
  ArrowRightLeft,
  Film,
  Headphones,
  Image,
  Scissors,
  Combine,
  Gauge,
  Camera,
  Clapperboard,
  PackageOpen,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMediaHandoff } from "@/hooks/use-media-handoff";
import {
  checkHandoffFiles,
  handoffFileIssue,
  mediaHandoffTargets,
  pathKey,
  uniqueHandoffPaths,
  type MediaHandoffTarget,
} from "@/lib/media-handoff";
import { usePlatform } from "@/hooks/use-platform";
import { useConverterWorkspace } from "@/store/converter-workspace";
import "./media-handoff-menu.css";

const icons = {
  video: Film,
  audio: Headphones,
  image: Image,
  trim: Scissors,
  merge: Combine,
  compress: Gauge,
  frame: Camera,
  gif: Clapperboard,
  mux: PackageOpen,
};
export interface MediaHandoffMenuProps {
  paths: string[];
  disabledReason?: string;
  compact?: boolean;
  testId?: string;
}
/** Only pass completed output paths. Empty paths disable the source explicitly. */
export function MediaHandoffMenu({
  paths,
  disabledReason,
  compact = true,
  testId,
}: MediaHandoffMenuProps) {
  const { t } = useTranslation(),
    handoff = useMediaHandoff(),
    description = useId();
  const blocked = disabledReason || handoff.sourceReason(paths);
  const label = t("mhContinue");
  const { shell } = usePlatform();
  const [open, setOpen] = useState(false);
  const [inspection, setInspection] = useState<{
    key: string;
    files: LocalFileCheck[];
    failed?: boolean;
  }>();
  const sourceKey = JSON.stringify(paths);
  useEffect(() => {
    if (!open || blocked) return;
    let current = true;
    const sourcePaths = uniqueHandoffPaths(JSON.parse(sourceKey) as string[]);
    setInspection(undefined);
    void (async () => {
      try {
        const files = await checkHandoffFiles(
          sourcePaths,
          (batch) => shell.checkFiles(batch, true),
          () => {
            if (!current) throw Error("disposed");
          },
        );
        if (current) setInspection({ key: sourceKey, files });
      } catch {
        if (current) setInspection({ key: sourceKey, files: [], failed: true });
      }
    })();
    return () => {
      current = false;
    };
  }, [open, blocked, sourceKey, shell]);
  function capabilityIssue(target: MediaHandoffTarget) {
    if (!inspection || inspection.key !== sourceKey) return "mhChecking";
    if (inspection.failed) return "mhInvalid";
    const format = useConverterWorkspace.getState().workspace.formats.audio;
    return paths.some((path) =>
      handoffFileIssue(
        target,
        inspection.files.find((file) => pathKey(file.path) === pathKey(path)),
        format,
      ),
    )
      ? "mhInvalid"
      : undefined;
  }
  return (
    <span
      className="media-handoff"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      title={blocked ? t(blocked) : label}
    >
      <Dropdown
        trigger={["click"]}
        open={open && !blocked}
        onOpenChange={setOpen}
        menu={{
          items: mediaHandoffTargets.map((target) => {
            const issue =
                disabledReason ||
                handoff.reason(target, paths) ||
                capabilityIssue(target),
              Icon = icons[target];
            return {
              key: target,
              icon: <Icon size={15} aria-hidden="true" />,
              disabled: !!issue,
              label: (
                <span className="media-handoff-label">
                  <span>{t(`mhTarget_${target}`)}</span>
                  {issue && <small>{t(issue)}</small>}
                </span>
              ),
            };
          }),
          onClick: ({ key }) => {
            setOpen(false);
            void handoff.send(key as MediaHandoffTarget, paths);
          },
        }}
      >
        <button
          type="button"
          className={compact ? "wb-icon-button" : "wb-secondary"}
          disabled={!!blocked}
          aria-label={label}
          aria-describedby={blocked ? description : undefined}
          aria-busy={handoff.sending}
          aria-haspopup="menu"
          data-testid={testId || "media-handoff"}
        >
          <ArrowRightLeft size={16} aria-hidden="true" />
          {!compact && label}
        </button>
      </Dropdown>
      {blocked && (
        <span id={description} className="media-handoff-description">
          {t(blocked)}
        </span>
      )}
    </span>
  );
}
