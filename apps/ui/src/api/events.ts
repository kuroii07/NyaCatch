// DOWNLOAD_EVENT_NAME is used as the channel name for dispatching download events
import { http } from "@/utils";
import { useDownloadStore } from "@/store/download";
import type {
  DownloadCreatedEvent,
  DownloadStatus,
  DownloadFailedEvent,
  DownloadProgressEvent,
  DownloadStoppedEvent,
} from "@mediago/shared-common";

type DownloadEvent =
  | DownloadCreatedEvent
  | DownloadFailedEvent
  | DownloadStoppedEvent
  | DownloadProgressEvent
  | { type: "start" | "success"; data: { id: number } }
  | { type: "reconnected"; data: null };

type DownloadCallback = (event: null, data: DownloadEvent) => void;
type ConfigChange = { key: string; value: unknown };
type ConfigCallback = (event: null, data: ConfigChange) => void;
interface TaskList {
  tasks: Array<{
    id: string;
    type: string;
    percent: number;
    speed: string;
    isLive: boolean;
    status: DownloadStatus;
  }>;
  total: number;
}

let es: EventSource | null = null;

const downloadListeners = new Set<DownloadCallback>();
const configListeners = new Set<ConfigCallback>();

let pollingTimer: ReturnType<typeof setTimeout> | undefined;
let pollGeneration = 0;

/**
 * Initialize Go Core SSE event stream.
 * Called once from App.tsx after discovering the core URL.
 */
export function initGoEvents(coreUrl: string) {
  if (es) {
    es.close();
  }

  cancelProgressPoll();
  es = new EventSource(`${coreUrl}/api/events`);

  let connected = false;
  es.addEventListener("open", () => {
    if (connected) dispatchDownload({ type: "reconnected", data: null });
    connected = true;
    scheduleProgressPoll();
  });
  es.addEventListener("error", () => {
    // Recheck while SSE is offline so missed start events can recover.
    if (pollingTimer === undefined) scheduleProgressPoll(5000);
  });

  // Task creation is broadcast from Go Core's download.Create handler.
  // Driving the sidebar badge from SSE (instead of the local `increase()`
  // call in the form/panel handlers) keeps the count correct across
  // WebContents — e.g. the source-extract overlay dialog has its own
  // Zustand instance and its local store updates never reach the main
  // window.
  es.addEventListener("download-create", (e) => {
    try {
      const payload = JSON.parse(e.data);
      const count =
        Number.isSafeInteger(payload?.count) && payload.count > 0
          ? payload.count
          : 1;
      const ids: number[] = Array.isArray(payload?.ids)
        ? payload.ids.map((id: unknown) => Number(id))
        : [];
      const { increase } = useDownloadStore.getState();
      increase(count);

      // Also fan out to download-event listeners so `useTasks` can
      // revalidate its list — otherwise tasks imported externally
      // (browser extension's HTTP mode, Docker clients) only bump
      // the sidebar badge and the list stays stale until a manual
      // refresh.
      dispatchDownload({ type: "created", data: { ids, count } });
    } catch {
      // ignore malformed payloads
    }
  });

  es.addEventListener("download-start", (e) => {
    const payload = JSON.parse(e.data);
    useDownloadStore.getState().resetEvent(Number(payload.id));
    dispatchDownload({ type: "start", data: { id: Number(payload.id) } });
    scheduleProgressPoll(150);
  });

  es.addEventListener("download-success", (e) => {
    const payload = JSON.parse(e.data);
    dispatchDownload({ type: "success", data: { id: Number(payload.id) } });
    scheduleProgressPoll(150);
  });

  es.addEventListener("download-failed", (e) => {
    const payload = JSON.parse(e.data);
    dispatchDownload({
      type: "failed",
      data: { id: Number(payload.id), error: payload.error },
    });
    scheduleProgressPoll(150);
  });

  es.addEventListener("download-stop", (e) => {
    const payload = JSON.parse(e.data);
    dispatchDownload({ type: "stopped", data: { id: Number(payload.id) } });
    scheduleProgressPoll(150);
  });

  es.addEventListener("config-changed", (e) => {
    const payload = JSON.parse(e.data);
    dispatchConfig({ key: payload.key, value: payload.value });
  });
}

/**
 * Subscribe to download events (start/success/failed/stopped/progress).
 * Callback receives (null, eventData) to match existing consumer pattern.
 * Returns an unsubscribe function.
 */
export function onDownloadEvent(cb: DownloadCallback): () => void {
  downloadListeners.add(cb);
  return () => {
    downloadListeners.delete(cb);
  };
}

/**
 * Subscribe to config-changed events.
 * Callback receives (null, { key, value }).
 * Returns an unsubscribe function.
 */
export function onConfigChanged(cb: ConfigCallback): () => void {
  configListeners.add(cb);
  return () => {
    configListeners.delete(cb);
  };
}

function dispatchDownload(data: DownloadEvent) {
  downloadListeners.forEach((cb) => cb(null, data));
}

function dispatchConfig(data: ConfigChange) {
  configListeners.forEach((cb) => cb(null, data));
}

// --- Progress polling (only while downloads are active) ---

function cancelProgressPoll() {
  clearTimeout(pollingTimer);
  pollingTimer = undefined;
  pollGeneration++;
}

// A late snapshot from the previous run must not restore a reset percentage.
function scheduleProgressPoll(delay = 0) {
  cancelProgressPoll();
  const generation = pollGeneration;
  pollingTimer = setTimeout(async () => {
    pollingTimer = undefined;
    try {
      const result = await http.get<TaskList, TaskList>("/api/tasks");
      if (generation !== pollGeneration) return;
      const active = result.tasks.filter((t) => t.status === "downloading");
      const progress = active
        .filter((t) => t.percent > 0 && t.percent < 100)
        .map((t) => ({
          id: Number(t.id),
          type: t.type,
          percent: String(t.percent),
          speed: t.speed || "",
          isLive: !!t.isLive,
          status: t.status,
        }));
      if (progress.length)
        dispatchDownload({ type: "progress", data: progress });
      if (active.length || result.tasks.some((t) => t.status === "pending"))
        scheduleProgressPoll(1000);
      else if (es?.readyState !== EventSource.OPEN) scheduleProgressPoll(5000);
    } catch {
      if (generation === pollGeneration) scheduleProgressPoll(5000);
    }
  }, delay);
}
