import { byteSize } from "@/lib/byte-size";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { useTranslation } from "react-i18next";
import { App } from "antd";
import { FolderOpen, RefreshCw, Play, X } from "lucide-react";
import type { Conversion, LocalFileCheck } from "@mediago/shared-common";
import { getCenterDetail, type CenterTask } from "@/api/task-center";
import { usePlatform } from "@/hooks/use-platform";
import { MediaHandoffMenu } from "@/components/media-handoff-menu";
import { LocalFailureGuide } from "@/components/local-failure-guide";
import { MediaFailureGuide } from "@/components/media-failure-guide";
import { getDownloadLog } from "@/api/download-task";
import { isWeb } from "@/utils";
import { centerDetailKey } from "@/api/task-cache";
import TrimPreview from "../trim-page/trim-preview";
import "../trim-page/trim.css";
import { TaskProgress } from "./task-status";
import { canAct, conversionInputs, taskKey } from "./model";

const seconds = (ms?: number) =>
  ms !== undefined && ms > 0 ? `${(ms / 1000).toFixed(2)} s` : "—";

const range = (v: { startMs: number; endMs?: number }) =>
  `${(v.startMs / 1000).toFixed(3)} – ${v.endMs === undefined ? "—" : (v.endMs / 1000).toFixed(3)} s`;

function RecordedSettings({ row }: { row: Conversion }) {
  const { t } = useTranslation(),
    o = row.options,
    c = o?.compress,
    cap = o?.capture;
  const pairs: [string, string | number | undefined][] = [
    ["tcFormat", row.outputFormat?.toUpperCase()],
    [
      "tcQuality",
      ["high", "medium", "low"].includes(row.quality)
        ? t(
            row.quality === "high"
              ? "cHigh"
              : row.quality === "medium"
                ? "cMedium"
                : "cLow",
          )
        : row.quality,
    ],
    ["tcOutputDir", o?.outputDir],
    ["tcMaxEdge", o?.maxEdge ? `${o.maxEdge} px` : undefined],
    ["tcAudio", o?.audioBitrate ? `${o.audioBitrate} kbps` : undefined],
    ["tcRange", o?.trim ? range(o.trim) : cap ? range(cap) : undefined],
    ["FPS", cap?.fps || c?.fps],
    [
      "tcLoop",
      cap?.loop === undefined ? undefined : t(cap.loop ? "tcYes" : "tcNo"),
    ],
    [
      "tcCodec",
      c
        ? `${c.codec.toUpperCase()} · ${c.encoder === "nvenc" ? "NVIDIA NVENC" : "CPU"}`
        : undefined,
    ],
    ["CRF", c && c.encoder !== "nvenc" && !c.targetBytes ? c.crf : undefined],
    ["CQ", c?.encoder === "nvenc" ? c.cq : undefined],
    ["tcPreset", c?.preset ? t(`vpSpeed_${c.preset}`) : undefined],
    [
      "tcAudio",
      c
        ? `${c.audio.toUpperCase()}${c.bitrate ? ` · ${c.bitrate} kbps` : ""}`
        : undefined,
    ],
    [
      "tcTarget",
      c?.targetBytes ? `${c.targetBytes / 1_000_000} MB` : undefined,
    ],
    ["tcTrial", c?.trial ? range(c.trial) : undefined],
    ["tcSubtitleFile", c?.subtitle?.path || o?.mux?.subtitlePath],
    ["tcAudio", o?.mux?.audioPath],
  ];
  return (
    <dl className="tc-properties">
      {pairs
        .filter(([, v]) => v !== undefined && v !== "")
        .map(([label, value], i) => (
          <div key={i}>
            <dt>{label.startsWith("tc") ? t(label) : label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function ResultDetail({
  task,
  revision,
  onRelated,
  onRetry,
  onStop,
  busy,
}: {
  task: CenterTask;
  revision: number;
  onRelated: (path: string) => void;
  onRetry: () => void;
  onStop: () => void;
  busy: boolean;
}) {
  const { t } = useTranslation(),
    { shell } = usePlatform(),
    { message } = App.useApp();
  const { data, error, isLoading } = useSWR(
    [centerDetailKey, taskKey(task), task.status, task.outputPath],
    () => getCenterDetail(task),
  );
  const [previewKey, setPreviewKey] = useState<string>();
  const [inspect, setInspect] = useState(0);
  const [inspection, setInspection] = useState<{
    key: string;
    files: LocalFileCheck[];
    failed?: boolean;
  }>();
  const conv = data && "path" in data ? data : undefined;
  const download = data && "url" in data ? data : undefined;
  const inputs = conv ? conversionInputs(conv) : [];
  const output =
    conv?.status === "done"
      ? conv.outputPath
      : download?.status === "success"
        ? download.file || download.outputPath || ""
        : "";
  // Probe only the primary input and output, never the whole task history or URLs.
  const probePaths = Array.from(
    new Set([inputs[0], output].filter((p): p is string => !!p)),
  );
  const probeKey = JSON.stringify([
    taskKey(task),
    probePaths,
    inspect,
    revision,
  ]);
  useEffect(() => {
    let alive = true;
    if (isWeb || !probePaths.length) {
      setInspection({ key: probeKey, files: [] });
      return;
    }
    setInspection(undefined);
    void shell
      .checkFiles(probePaths, true)
      .then((files) => {
        if (alive) setInspection({ key: probeKey, files });
      })
      .catch(() => {
        if (alive) setInspection({ key: probeKey, files: [], failed: true });
      });
    return () => {
      alive = false;
    };
    // Paths are represented in probeKey so equivalent polling responses do not restart ffprobe.
  }, [probeKey, shell]);
  const files = inspection?.key === probeKey ? inspection.files : [];
  const inputFile = files.find((f) => f.path === inputs[0]),
    outputFile = files.find((f) => f.path === output);
  const { data: log } = useSWR(
    download?.status === "failed" ? ["center-log", task.id] : null,
    () => getDownloadLog(task.id),
  );
  async function reveal(path: string) {
    try {
      await shell.reveal(path);
    } catch (e) {
      message.error(e instanceof Error ? e.message : t("tcFileMissing"));
    }
  }
  function filePanel(path: string, file?: LocalFileCheck, result = false) {
    const media = result && file?.available && !isWeb ? file.media : undefined;
    const canPreview =
      media && media.durationMs > 0 && (media.hasVideo || media.hasAudio);
    const showing = previewKey === probeKey;
    return (
      <div className="tc-file" key={path}>
        <p className="tc-path">{path}</p>
        <div className="tc-file-actions">
          {canPreview && (
            <button
              type="button"
              data-testid="center-preview"
              className="wb-secondary"
              aria-expanded={showing}
              onClick={() => setPreviewKey(showing ? undefined : probeKey)}
            >
              {showing ? <X size={14} /> : <Play size={14} />}
              {t(showing ? "tcClosePreview" : "trPreview")}
            </button>
          )}
          {!isWeb && (
            <button
              type="button"
              className="wb-secondary"
              disabled={!file?.available}
              onClick={() => void reveal(path)}
            >
              <FolderOpen size={14} />
              {t("cOpenFolder")}
            </button>
          )}
          <button
            type="button"
            className="wb-secondary"
            onClick={() => onRelated(path)}
          >
            {t("tcRelated")}
          </button>
        </div>
        {canPreview && showing && (
          <TrimPreview
            path={path}
            previewOnly
            previewErrorKey="tcPreviewError"
            hasVideo={media.hasVideo}
            duration={media.durationMs}
            start=""
            end=""
            disabled={false}
            change={() => {}}
          />
        )}
        {file?.available ? (
          <dl className="tc-properties">
            <div>
              <dt>{t("tcFormat")}</dt>
              <dd>
                {path
                  .split(/[\\/]/)
                  .pop()
                  ?.split(".")
                  .slice(1)
                  .pop()
                  ?.toUpperCase() || "—"}
              </dd>
            </div>
            <div>
              <dt>{t("tcCodec")}</dt>
              <dd>
                {[file.video?.codec, file.audio?.codec]
                  .filter(Boolean)
                  .join(" / ") || "—"}
              </dd>
            </div>
            <div>
              <dt>{t("tcDimensions")}</dt>
              <dd>
                {file.video
                  ? `${file.video.width} × ${file.video.height}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt>{t("tcDuration")}</dt>
              <dd>
                {seconds(file.media?.durationMs || file.video?.durationMs)}
              </dd>
            </div>
            <div>
              <dt>{t("tcSize")}</dt>
              <dd>{byteSize(file.size)}</dd>
            </div>
          </dl>
        ) : (
          <p className="tc-note">
            {file
              ? t("tcFileMissing")
              : t(
                  isWeb
                    ? "tcUnavailable"
                    : inspection?.failed
                      ? "tcInspectFailed"
                      : "cLoading",
                )}
          </p>
        )}
      </div>
    );
  }
  if (error) return <p role="alert">{t("tcLoadError")}</p>;
  if (isLoading || !data) return <p role="status">{t("cLoading")}</p>;
  return (
    <div className="tc-detail-content" data-testid="task-result-detail">
      <header>
        <h2>{task.name || task.path || `#${task.id}`}</h2>
        <small>
          {t(`tcKind_${task.kind}`)} · #{task.id}
        </small>
      </header>
      {["waiting", "running", "stopped"].includes(task.state) && (
        <div className="tc-current-task">
          <TaskProgress task={task} />
          {canAct(task, "start") && (
            <button
              type="button"
              className="wb-secondary"
              disabled={busy}
              onClick={onRetry}
            >
              {t(task.state === "waiting" ? "tcStart" : "tcRetry")}
            </button>
          )}
          {canAct(task, "stop") && (
            <button
              type="button"
              className="wb-secondary"
              disabled={busy}
              onClick={onStop}
            >
              {t("tcStop")}
            </button>
          )}
        </div>
      )}
      {task.state === "failed" && conv?.status === "failed" && (
        <LocalFailureGuide row={conv} onRetry={onRetry} busy={busy} />
      )}
      {download?.status === "failed" && (
        <>
          <MediaFailureGuide
            detail={log?.log || ""}
            sourceURL={download.url}
            onRetry={onRetry}
            busy={busy}
            retryLabel="tcRetry"
          />
          <details>
            <summary>{t("lfDetails")}</summary>
            <pre className="local-failure-detail">
              {log?.log || t("tcUnavailable")}
            </pre>
          </details>
        </>
      )}
      {task.state === "done" && (
        <section>
          <h3>{t("tcOutput")}</h3>
          {inputs.length === 1 &&
            inputFile?.available &&
            outputFile?.available &&
            (inputFile.size || 0) > 0 &&
            outputFile.size !== undefined && (
              <p data-testid="result-size-change">
                {t("tcChange")}: {byteSize(inputFile.size)} →{" "}
                {byteSize(outputFile.size)} (
                {((outputFile.size / (inputFile.size || 1) - 1) * 100).toFixed(
                  1,
                )}
                %)
              </p>
            )}
          {output ? (
            filePanel(output, outputFile, true)
          ) : (
            <p>{t("tcUnavailable")}</p>
          )}
          {output && !isWeb && (
            <MediaHandoffMenu
              paths={[output]}
              compact={false}
              testId="center-result-handoff"
            />
          )}
        </section>
      )}
      <section>
        <h3>{t("tcInputs")}</h3>
        {inputs[0] ? (
          filePanel(inputs[0], inputFile)
        ) : (
          <p className="tc-path">{download?.url || t("tcUnavailable")}</p>
        )}
        {inputs.length > 1 && (
          <details>
            <summary>
              {t("tcInputs")} · {inputs.length}
            </summary>
            {inputs.slice(1).map((path, index) => (
              <div key={index}>
                <p className="tc-path">{path}</p>
                <button
                  type="button"
                  className="wb-secondary"
                  onClick={() => onRelated(path)}
                >
                  {t("tcRelated")}
                </button>
              </div>
            ))}
          </details>
        )}
      </section>
      <section>
        <h3>{t("tcParams")}</h3>
        {conv ? (
          <RecordedSettings row={conv} />
        ) : (
          <dl className="tc-properties">
            <div>
              <dt>{t("tcFormat")}</dt>
              <dd>{download?.type || t("tcUnavailable")}</dd>
            </div>
            <div>
              <dt>{t("tcOutputDir")}</dt>
              <dd>
                {download?.options?.saveDir || download?.folder || t("tcAuto")}
              </dd>
            </div>
          </dl>
        )}
      </section>
      {!isWeb && probePaths.length > 0 && (
        <div>
          <button
            type="button"
            className="wb-secondary"
            onClick={() => setInspect((n) => n + 1)}
          >
            <RefreshCw size={14} />
            {t("tcInspect")}
          </button>
          <p className="tc-note">{t("tcFileNote")}</p>
        </div>
      )}
    </div>
  );
}
