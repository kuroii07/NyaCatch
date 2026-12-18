import { useMemoizedFn } from "ahooks";
import { App, Input } from "antd";
import {
  FileSearch,
  Search,
  Settings2,
  Trash2,
  X,
  ScanSearch,
  MapPin,
  Film,
  FileMusic,
  RefreshCw,
} from "lucide-react";
import {
  capturedContextKey,
  capturedXIdentity,
  type CapturedSourceContext,
} from "@mediago/shared-common";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { createDownloadTasks } from "@/api/download-task";
import { usePlatform } from "@/hooks/use-platform";
import {
  browserSourcesSelector,
  BrowserStatus,
  type SourceData,
  setBrowserSelector,
  useBrowserStore,
} from "@/store/browser";
import {
  filterSources,
  sourceGroup,
  sourceHost,
  sourceFilename,
  sourceDownloadName,
  type SourceGroup,
  groupCapturedSources,
  type CapturedGroup,
} from "../source-model";
import { useSourceContexts } from "../use-source-contexts";

const groupKeys = {
  all: "seAll",
  stream: "seStream",
  file: "seFile",
  platform: "sePlatform",
} as const;

interface SourceItemProps {
  item: SourceData;
  pending: boolean;
  onDelete: (url: string) => void;
  onEdit: (items: SourceData[]) => void;
  onDownload: (item: SourceData) => void;
  children?: ReactNode;
  deleteLabel?: string;
  title?: string;
  context?: CapturedSourceContext;
  identity?: string;
  format?: string;
  onLocate?: () => void;
  locating?: boolean;
  kind?: CapturedGroup["variants"][number]["kind"];
}

const SourceItem = memo(function SourceItem({
  item,
  pending,
  onDelete,
  onEdit,
  onDownload,
  children,
  deleteLabel,
  title,
  context,
  identity,
  format,
  onLocate,
  locating,
  kind,
}: SourceItemProps) {
  const { t } = useTranslation();
  const [failedPoster, setFailedPoster] = useState("");
  return (
    <article className="se-resource" data-testid="source-resource">
      <div className="se-resource-meta">
        <span data-testid="source-role">
          {t(
            kind === "master"
              ? "seMasterPlaylist"
              : kind === "audio"
                ? "seAudioSubstream"
                : kind === "video"
                  ? "seVideoSubstream"
                  : groupKeys[sourceGroup(item.type)],
          )}
        </span>
        <small>{sourceHost(item.url)}</small>
      </div>
      <div className="se-resource-identity">
        <div className="se-resource-poster">
          {context?.poster && failedPoster !== context.poster ? (
            <img
              src={context.poster}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              crossOrigin="anonymous"
              onError={() => setFailedPoster(context.poster)}
              data-testid="source-poster"
            />
          ) : kind === "audio" ? (
            <FileMusic size={24} aria-hidden="true" />
          ) : (
            <Film size={24} aria-hidden="true" />
          )}
        </div>
        <div className="se-resource-description">
          <h3 title={title || item.name}>
            {title || item.name || sourceHost(item.url) || t("seUntitled")}
          </h3>
          {context?.author && (
            <p
              className="se-source-author"
              title={context.author}
              data-testid="source-author"
            >
              {context.author}
            </p>
          )}
          {format && <p className="se-source-format">{format}</p>}
          {!identity && sourceGroup(item.type) !== "platform" && (
            <p className="se-source-id" title={sourceFilename(item.url)}>
              {sourceFilename(item.url)}
            </p>
          )}
          {identity && (
            <p className="se-source-id" title={identity}>
              {t("seMediaIdentity", { id: identity })}
            </p>
          )}
        </div>
      </div>
      {!context?.postURL && identity && (
        <p className="se-context-note">{t("seContextUnknown")}</p>
      )}
      {(kind === "master" || kind === "video" || kind === "audio") && (
        <p className="se-context-note" data-testid="source-stream-hint">
          {t(kind === "master" ? "seMasterHint" : "seSubstreamHint")}
        </p>
      )}
      {children}
      <details className="se-resource-details">
        <summary>{t("seDetails")}</summary>
        <p>
          {t("seSourcePage", {
            name: item.name || sourceHost(item.documentURL),
          })}
        </p>
        <code>{item.url}</code>
      </details>
      <div className="se-resource-actions">
        {onLocate && (
          <button
            type="button"
            className="wb-secondary"
            data-testid="source-locate"
            disabled={pending || locating}
            onClick={onLocate}
          >
            <MapPin size={14} aria-hidden="true" />
            {t(locating ? "seLocating" : "seLocateVideo")}
          </button>
        )}
        <button
          type="button"
          className="wb-icon-button"
          aria-label={deleteLabel || t("delete")}
          title={deleteLabel || t("delete")}
          onClick={() => onDelete(item.url)}
          disabled={pending}
        >
          <Trash2 size={15} />
        </button>
        <button
          type="button"
          className="wb-secondary se-resource-settings"
          onClick={() => onEdit([item])}
          disabled={pending}
        >
          <Settings2 size={15} />
          {t("seSettings")}
        </button>
        <button
          type="button"
          className="wb-primary"
          onClick={() => onDownload(item)}
          disabled={pending}
        >
          {t(
            pending
              ? "seSubmitting"
              : kind === "audio"
                ? "seDownloadAudioSubstream"
                : kind === "video"
                  ? "seDownloadVideoSubstream"
                  : "downloadNow",
          )}
        </button>
      </div>
    </article>
  );
});

function ResourceGroup({
  group,
  pending,
  onDelete,
  onEdit,
  onDownload,
  position,
  context,
}: {
  group: CapturedGroup;
  pending: string[];
  onDelete: (url: string) => void;
  onEdit: (items: SourceData[]) => void;
  onDownload: (item: SourceData) => void;
  position: number;
  context?: CapturedSourceContext;
}) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState("");
  const [request, setRequest] = useState("");
  const [locating, setLocating] = useState(false);
  const locateLock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const { browser } = usePlatform();
  const { message } = App.useApp();
  const variant =
    group.variants.find((v) => v.key === choice) || group.variants[0];
  const item =
    variant.requests.find((r) => r.url === request) ||
    variant.requests[variant.requests.length - 1];
  const busy = group.requests.some((r) => pending.includes(r.url));
  const hasMaster = group.variants.some((v) => v.kind === "master");
  const visibleVariants = hasMaster
    ? group.variants.filter(
        (v) => (v.kind !== "audio" && v.kind !== "video") || v === variant,
      )
    : group.variants;
  const identity = capturedXIdentity(item.url);
  const format = [
    identity?.width && identity.height
      ? `${identity.width}×${identity.height}`
      : "",
    identity?.format ||
      /\.(mp4|m3u8|webm|m4a|mp3)(?:[?#]|$)/i.exec(item.url)?.[1]?.toUpperCase(),
    identity?.codec,
    identity?.bitrate ? `${Math.round(identity.bitrate / 1000)} kbps` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const title =
    context?.title ||
    (sourceGroup(item.type) === "platform"
      ? item.name
      : t("seResourceNumber", { number: String(position).padStart(2, "0") }));
  const selected = context?.title
    ? { ...item, name: sourceDownloadName(context.title) }
    : item;
  function variantLabel(v: CapturedGroup["variants"][number]) {
    const quality = v.height
      ? `${v.height}p`
      : t(sourceGroup(v.type) === "stream" ? "sePlaylist" : "seUnknownQuality");
    const name =
      v.kind === "master"
        ? t("seMasterPlaylist")
        : v.kind === "audio"
          ? t("seAudioSubstream")
          : v.kind === "video"
            ? `${t("seVideoSubstream")} · ${quality}`
            : quality;
    return [
      name,
      v.format || t(groupKeys[sourceGroup(v.type)]),
      v.codec,
      v.bitrate ? `${Math.round(v.bitrate / 1000)} kbps` : "",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  async function locate() {
    if (!identity || locateLock.current) return;
    locateLock.current = true;
    setLocating(true);
    try {
      if (!(await browser.locateSource(identity.key)) && mounted.current)
        message.info(t("seLocateMissing"));
    } catch {
      if (mounted.current) message.error(t("seLocateFailed"));
    } finally {
      locateLock.current = false;
      if (mounted.current) setLocating(false);
    }
  }
  return (
    <SourceItem
      item={item}
      pending={busy}
      onEdit={() => onEdit([selected])}
      onDownload={() => onDownload(selected)}
      title={title}
      context={context}
      identity={identity?.id}
      format={format}
      locating={locating}
      kind={variant.kind}
      onLocate={identity ? () => void locate() : undefined}
      deleteLabel={t("seRemoveGroup", { count: group.requests.length })}
      onDelete={() => group.requests.forEach((r) => onDelete(r.url))}
    >
      {group.variants.length > 1 && (
        <label className="se-variant">
          <span>{t("seChooseVariant")}</span>
          <select
            data-testid="source-variant"
            value={variant.key}
            disabled={busy}
            onChange={(e) => {
              setChoice(e.target.value);
              setRequest("");
            }}
          >
            {visibleVariants.map((v) => (
              <option key={v.key} value={v.key}>
                {variantLabel(v)}
              </option>
            ))}
          </select>
        </label>
      )}
      {group.requests.length > 1 && (
        <details
          className="se-resource-details se-request-details"
          data-testid="source-group-requests"
        >
          <summary>
            {t(hasMaster ? "seRequestsAndTracks" : "seRequestsDetails", {
              count: group.requests.length,
            })}
          </summary>
          {group.requests.map((r) => (
            <div className="se-original-request" key={r.url}>
              <small>
                {variantLabel(
                  group.variants.find((v) =>
                    v.requests.some((q) => q.url === r.url),
                  ) || variant,
                )}
              </small>
              <code>{r.url}</code>
              <button
                type="button"
                className="wb-secondary se-use-request"
                disabled={busy}
                aria-pressed={r.url === item.url}
                onClick={() => {
                  const next = group.variants.find((v) =>
                    v.requests.some((q) => q.url === r.url),
                  );
                  if (!next) return;
                  setChoice(next.key);
                  setRequest(r.url);
                }}
              >
                {t(r.url === item.url ? "seRequestSelected" : "seUseRequest")}
              </button>
            </div>
          ))}
        </details>
      )}
    </SourceItem>
  );
}

export function BrowserViewPanel({ onClose }: { onClose: () => void }) {
  const { sources } = useBrowserStore(useShallow(browserSourcesSelector));
  const { deleteSource, clearSources, restoreCapture } = useBrowserStore(
    useShallow(setBrowserSelector),
  );
  const { t } = useTranslation();
  const { browser } = usePlatform();
  const { message } = App.useApp();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<SourceGroup>("all");
  const [confirmClear, setConfirmClear] = useState(false);
  const [pending, setPending] = useState<string[]>([]);
  const pageStatus = useBrowserStore((state) => state.status);
  const [recapturing, setRecapturing] = useState(false);
  const [feedback, setFeedback] = useState<
    { restored: number } | "failed" | null
  >(null);
  const generation = useBrowserStore((state) => state.captureGeneration);
  const editRevision = useBrowserStore((state) => state.captureEditRevision);
  const activeRead = useRef<symbol | null>(null);
  useEffect(() => {
    setFeedback(null);
    setRecapturing(false);
    return () => {
      activeRead.current = null;
    };
  }, [generation, editRevision, pageStatus]);
  useEffect(() => {
    if (!feedback || feedback === "failed") return;
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const inFlight = useRef(new Set<string>());
  const { contexts, refresh, reading, failed } = useSourceContexts(sources);
  const filtered = useMemo(
    () => filterSources(sources, query, group, contexts),
    [sources, query, group, contexts],
  );
  const grouped = useMemo(() => groupCapturedSources(filtered), [filtered]);
  const allGroups = useMemo(() => groupCapturedSources(sources), [sources]);

  const resetFilters = () => {
    setQuery("");
    setGroup("all");
  };
  const recapture = useMemoizedFn(async () => {
    if (
      activeRead.current ||
      pending.length ||
      pageStatus !== BrowserStatus.Loaded
    )
      return;
    const token = Symbol();
    activeRead.current = token;
    setFeedback(null);
    setRecapturing(true);
    const isCurrent = () => {
      const state = useBrowserStore.getState();
      return (
        activeRead.current === token &&
        state.status === BrowserStatus.Loaded &&
        state.captureGeneration === generation &&
        state.captureEditRevision === editRevision
      );
    };
    try {
      const snapshot = await browser.captureSources();
      if (!isCurrent() || snapshot.generation !== generation) return;
      // Live detections may arrive during IPC. Count only URLs added by this restore.
      const before = useBrowserStore.getState().sources.length;
      if (restoreCapture(snapshot, editRevision)) {
        resetFilters();
        setConfirmClear(false);
        setFeedback({
          restored: useBrowserStore.getState().sources.length - before,
        });
      }
    } catch {
      if (isCurrent()) setFeedback("failed");
    } finally {
      if (activeRead.current === token) {
        activeRead.current = null;
        setRecapturing(false);
      }
    }
  });
  const handleEdit = useMemoizedFn((items: SourceData[]) => {
    browser.showDownloadDialog(items);
  });
  const handleDownloadNow = useMemoizedFn(async (item: SourceData) => {
    // Keep rapid clicks from creating multiple tasks while the first request is pending.
    if (inFlight.current.has(item.url)) return;
    inFlight.current.add(item.url);
    setPending([...inFlight.current]);
    try {
      await createDownloadTasks(
        [
          {
            url: item.url,
            name: item.name,
            headers: item.headers,
            type: item.type,
            folder: "",
          },
        ],
        true,
      );
      message.success(t("seAdded"));
    } catch (error) {
      message.error(error instanceof Error ? error.message : String(error));
    } finally {
      inFlight.current.delete(item.url);
      setPending([...inFlight.current]);
    }
  });

  return (
    <section
      className="se-capture"
      aria-label={t("seCaptured")}
      data-testid="source-capture"
    >
      <header className="se-capture-heading">
        <h2>
          {t("seCaptured")}{" "}
          <small data-testid="source-count" role="status" aria-atomic="true">
            {feedback ? (
              <span
                className="se-refresh-result"
                data-testid="source-refresh-result"
                data-error={feedback === "failed"}
              >
                {feedback === "failed"
                  ? t("seRecaptureFailed")
                  : feedback.restored
                    ? t("seRecaptured", { count: feedback.restored })
                    : t(sources.length ? "seUpToDate" : "seNoCapturedRequests")}
              </span>
            ) : (
              t("seResourceSummary", {
                groups: allGroups.groups.length,
                requests: sources.length,
              })
            )}
          </small>
        </h2>
        <div className="se-capture-heading-actions">
          <button
            type="button"
            className="wb-icon-button"
            data-testid="source-identify"
            aria-label={t("seIdentifySources")}
            title={t("seIdentifySources")}
            disabled={!sources.length || reading}
            onClick={() => void refresh()}
          >
            <ScanSearch size={16} />
          </button>
          <button
            type="button"
            className="wb-icon-button"
            aria-label={t("clear")}
            title={t("clear")}
            disabled={!sources.length || !!pending.length || recapturing}
            onClick={() => setConfirmClear(true)}
            data-testid="source-clear"
          >
            <Trash2 size={16} />
          </button>
          <button
            type="button"
            className="wb-icon-button"
            data-testid="source-recapture"
            aria-label={t("seRecapture")}
            title={t("seRecaptureHint")}
            aria-busy={recapturing}
            disabled={
              pageStatus !== BrowserStatus.Loaded ||
              !!pending.length ||
              recapturing
            }
            onClick={() => void recapture()}
          >
            <RefreshCw
              size={16}
              className={recapturing ? "wb-spin" : undefined}
            />
          </button>
          <button
            type="button"
            className="wb-icon-button"
            data-testid="source-capture-close"
            aria-label={t("seCloseCapture")}
            title={t("seCloseCapture")}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </div>
      </header>
      {confirmClear && (
        <div className="se-clear-confirm" role="alert">
          <p>{t("seClearConfirm")}</p>
          <div>
            <button
              type="button"
              className="wb-secondary"
              onClick={() => setConfirmClear(false)}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              className="wb-secondary"
              data-testid="source-clear-confirm"
              disabled={!!pending.length || recapturing}
              onClick={() => {
                clearSources();
                setConfirmClear(false);
              }}
            >
              {t("confirm")}
            </button>
          </div>
        </div>
      )}
      <div className="se-filters">
        <Input
          prefix={<Search size={15} aria-hidden="true" />}
          aria-label={t("seSearch")}
          placeholder={t("seSearch")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          data-testid="source-search"
        />
        <select
          aria-label={t("seType")}
          value={group}
          onChange={(event) => setGroup(event.target.value as SourceGroup)}
          data-testid="source-type"
        >
          {Object.entries(groupKeys).map(([key, label]) => (
            <option key={key} value={key}>
              {t(label)}
            </option>
          ))}
        </select>
      </div>
      <div className="se-resource-list" data-testid="source-resource-list">
        {failed && (
          <p className="se-context-note" role="status">
            {t("seContextReadFailed")}
          </p>
        )}
        {!!sources.length && (
          <p className="se-group-hint">{t("seGroupedHint")}</p>
        )}
        {!filtered.length ? (
          <div className="se-empty" data-testid="source-empty">
            <FileSearch size={30} aria-hidden="true" />
            <strong>{t(sources.length ? "seNoMatches" : "seWaiting")}</strong>
            {query.trim() || group !== "all" ? (
              <button
                type="button"
                className="wb-secondary"
                onClick={resetFilters}
              >
                {t("seResetFilters")}
              </button>
            ) : (
              <p>{t("seWaitingHint")}</p>
            )}
          </div>
        ) : (
          grouped.groups.map((capturedGroup) => (
            <ResourceGroup
              key={capturedGroup.key}
              group={capturedGroup}
              pending={pending}
              onDelete={deleteSource}
              onEdit={handleEdit}
              onDownload={handleDownloadNow}
              position={
                allGroups.groups.findIndex(
                  (item) => item.key === capturedGroup.key,
                ) + 1
              }
              context={
                contexts[capturedContextKey(capturedGroup.requests[0]) || ""]
              }
            />
          ))
        )}
        {grouped.auxiliary.length > 0 && (
          <details className="se-auxiliary" data-testid="source-auxiliary">
            <summary>
              {t("seAuxiliary", { count: grouped.auxiliary.length })}
            </summary>
            <p>{t("seAuxiliaryHint")}</p>
            {grouped.auxiliary.map((item) => (
              <SourceItem
                key={item.url}
                item={item}
                pending={pending.includes(item.url)}
                onDelete={deleteSource}
                onEdit={handleEdit}
                onDownload={handleDownloadNow}
                title={(() => {
                  try {
                    return decodeURIComponent(
                      new URL(item.url).pathname.split("/").pop() || "",
                    );
                  } catch {
                    return t("seUntitled");
                  }
                })()}
              />
            ))}
          </details>
        )}
      </div>
    </section>
  );
}
