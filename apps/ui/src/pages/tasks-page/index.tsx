import { taskListKey, isDownloadList } from "@/api/task-cache";
import { useSearchParams } from "react-router-dom";
import { useEffect, useId, useRef, useState } from "react";
import { App, Dropdown } from "antd";
import useSWR, { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import { DownloadFilter, DownloadType } from "@mediago/shared-common";
import { Play, RefreshCw, Search, Square, Trash2 } from "lucide-react";
import {
  getDownloadTasks,
  startDownload,
  stopDownload,
  deleteDownloadTask,
} from "@/api/download-task";
import { useAppStore } from "@/store/app";
import { useMediaTaskEvents } from "@/hooks/use-media-task-events";
import { useListMotion } from "@/hooks/use-list-motion";
import { useUrlInvoke } from "@/hooks/use-url-invoke";
import DownloadForm, { type DownloadFormRef } from "@/components/download-form";
import { MediaTaskRow } from "@/components/media-task-row";
import { canRemove, canStart, canStop, selectTaskIds } from "./task-selection";
import { isWeb } from "@/utils";
import { MediaHandoffMenu } from "@/components/media-handoff-menu";
import { useMediaHandoff } from "@/hooks/use-media-handoff";
import {
  mediaHandoffTargets,
  type MediaHandoffTarget,
} from "@/lib/media-handoff";
import { conversionModes } from "../converter-page/converter-workspace";
import type { ConversionMode } from "../converter-page/converter-model";

export default function TasksPage({
  filter = DownloadFilter.list,
}: {
  filter?: DownloadFilter;
}) {
  const { t } = useTranslation();
  const { message, modal } = App.useApp();
  const handoff = useMediaHandoff();
  const { mutate: mutateCache } = useSWRConfig();
  const local = useAppStore((state) => state.local);
  const [params] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const [search, setSearch] = useState(params.get("search") || "");
  useEffect(() => {
    setInput(params.get("search") || "");
  }, [params]);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const anchor = useRef<number | undefined>(undefined);
  const contextIds = useRef<number[]>([]);
  const form = useRef<DownloadFormRef>(null);
  const id = useId();
  const { data, error, isLoading, mutate } = useSWR(
    [taskListKey, filter, page, pageSize, search, status, local],
    () => getDownloadTasks({ current: page, pageSize, filter, search, status }),
  );
  useMediaTaskEvents(mutate);
  useUrlInvoke({
    onOpenForm: (item) => form.current?.openModal(item),
    refresh: () => {
      void mutate();
    },
  });
  const tasks = data?.list || [];
  const ids = tasks.map((task) => task.id);
  const listRef = useRef<HTMLDivElement>(null);
  useListMotion(
    listRef,
    ids,
    JSON.stringify([filter, page, pageSize, search, status, local]),
  );
  const total = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    const query = input.trim();
    if (query === search) return;
    const timer = setTimeout(() => {
      setSearch(query);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [input, search]);
  useEffect(() => {
    setPage(1);
    setStatus("");
    setSelected([]);
  }, [filter]);
  useEffect(() => {
    setSelected((current) => current.filter((value) => ids.includes(value)));
  }, [data]);
  useEffect(() => {
    // A new SWR key has no total until its page arrives.
    if (data && page > pages) setPage(pages);
  }, [data, pages, page]);
  async function refresh() {
    await mutateCache(isDownloadList);
  }
  async function run(idsToUse: number[], action: "start" | "stop" | "remove") {
    if (running.current) return;
    const targets = tasks.filter(
      (task) =>
        idsToUse.includes(task.id) &&
        (action === "start"
          ? canStart(task.status)
          : action === "remove"
            ? canRemove(task.status)
            : canStop(task.status)),
    );
    if (!targets.length) {
      message.info(t("v4RemoveBlocked"));
      return;
    }
    running.current = true;
    setBusy(true);
    try {
      const results = await Promise.allSettled(
        targets.map((task) =>
          action === "start"
            ? startDownload(task.id)
            : action === "stop"
              ? stopDownload(task.id)
              : deleteDownloadTask(task.id),
        ),
      );
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length) {
        message.error(
          t("v4ActionError", { count: failed.length }) +
            " · " +
            String((failed[0] as PromiseRejectedResult).reason?.message || ""),
        );
      }
      setSelected([]);
      await refresh();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  function remove(idsToUse: number[]) {
    const removable = tasks.filter(
      (task) => idsToUse.includes(task.id) && canRemove(task.status),
    );
    if (!removable.length) {
      message.info(t("v4RemoveBlocked"));
      return;
    }
    modal.confirm({
      title: t("v4RemoveTitle"),
      content: t("v4RemoveHint", { count: removable.length }),
      okText: t("v4Remove"),
      okButtonProps: { danger: true },
      onOk: () =>
        run(
          removable.map((task) => task.id),
          "remove",
        ),
    });
  }
  function pathsFor(idsToUse: number[]) {
    return idsToUse.map((taskId) => {
      const task = tasks.find((item) => item.id === taskId);
      return task?.status === "success" && task.exists
        ? task.file || task.outputPath || ""
        : "";
    });
  }
  async function sendToConverter(idsToUse: number[], mode: ConversionMode) {
    if (!running.current) await handoff.send(mode, pathsFor(idsToUse));
  }
  async function sendToTrim(idsToUse: number[]) {
    if (!running.current) await handoff.send("trim", pathsFor(idsToUse));
  }
  const conversionMenu = conversionModes.map((mode) => ({
    key: "convert-" + mode,
    label: t(
      mode === "video" ? "cVideo" : mode === "audio" ? "cAudio" : "cImage",
    ),
  }));
  const selectedTasks = tasks.filter((task) => selected.includes(task.id));
  const startCount = selectedTasks.filter((task) =>
    canStart(task.status),
  ).length;
  const stopCount = selectedTasks.filter((task) => canStop(task.status)).length;
  const removeCount = selectedTasks.filter((task) =>
    canRemove(task.status),
  ).length;
  const canBulkStart = startCount > 0;
  const canBulkStop = stopCount > 0;
  const canBulkRemove = removeCount > 0;
  return (
    <div className="wb-page v4-tasks-page" data-testid="tasks-page">
      <header className="wb-page-heading">
        <div>
          <h1>
            {t(
              filter === DownloadFilter.done
                ? "downloadComplete"
                : "downloadList",
            )}
          </h1>
          <p>{t("v4TasksHint")}</p>
        </div>
        <button
          className="wb-secondary"
          type="button"
          onClick={() =>
            form.current?.openModal({ batch: true, type: DownloadType.youtube })
          }
        >
          {t("v4Advanced")}
        </button>
      </header>
      <div className="v4-task-toolbar">
        <label className="v4-search">
          <Search size={18} />
          <input
            data-testid="task-search"
            placeholder={t("v4Search")}
            aria-label={t("v4Search")}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
        </label>
        <select
          aria-label={t("v4AllStatuses")}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">{t("v4AllStatuses")}</option>
          {(filter === DownloadFilter.done
            ? ["success"]
            : ["ready", "pending", "downloading", "stopped", "failed"]
          ).map((value) => (
            <option key={value} value={value}>
              {t("v4Status_" + value)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="wb-icon-button"
          aria-label={t("v4Refresh")}
          onClick={() => void refresh()}
        >
          <RefreshCw size={18} />
        </button>
      </div>
      <div className="v4-bulk-toolbar">
        <label>
          <input
            type="checkbox"
            aria-label={t("v4SelectAll")}
            checked={
              !!ids.length && ids.every((value) => selected.includes(value))
            }
            ref={(node) => {
              if (node)
                node.indeterminate =
                  selected.length > 0 &&
                  !ids.every((value) => selected.includes(value));
            }}
            onChange={() =>
              setSelected(
                ids.every((value) => selected.includes(value)) ? [] : ids,
              )
            }
          />
          <span>
            {selected.length
              ? t("v4Selected", { count: selected.length })
              : t("v4Total", { count: total })}
          </span>
        </label>
        <div>
          <MediaHandoffMenu
            compact={false}
            paths={pathsFor(selected)}
            disabledReason={busy ? "mhSending" : undefined}
            testId="tasks-handoff"
          />
          <button
            type="button"
            disabled={busy || !canBulkStart}
            onClick={() => void run(selected, "start")}
          >
            <Play size={15} />
            {t("v4Start")} {startCount > 0 && `(${startCount})`}
          </button>
          <button
            type="button"
            disabled={busy || !canBulkStop}
            onClick={() => void run(selected, "stop")}
          >
            <Square size={14} />
            {t("v4Stop")} {stopCount > 0 && `(${stopCount})`}
          </button>
          <button
            type="button"
            disabled={busy || !canBulkRemove}
            onClick={() => remove(selected)}
          >
            <Trash2 size={15} />
            {t("v4Remove")} {removeCount > 0 && `(${removeCount})`}
          </button>
          {selected.length > 0 && (
            <button type="button" onClick={() => setSelected([])}>
              {t("v4ClearSelection")}
            </button>
          )}
        </div>
      </div>
      <div
        ref={listRef}
        className="v4-task-list nc-list-motion"
        aria-label={t("downloadList")}
      >
        {isLoading && (
          <p className="v4-list-message" role="status">
            {t("wbLoading")}
          </p>
        )}
        {error && (
          <div className="wb-error" role="alert">
            {t("wbTasksError")}{" "}
            <button type="button" onClick={() => void mutate()}>
              {t("wbRetry")}
            </button>
          </div>
        )}
        {!isLoading && !error && !tasks.length && (
          <div className="v4-list-message">{t("v4NoResults")}</div>
        )}
        {tasks.map((task) => (
          <Dropdown
            key={task.id}
            trigger={["contextMenu"]}
            menu={{
              items: [
                {
                  key: "handoff",
                  label: t("mhContinue"),
                  disabled:
                    busy ||
                    !!handoff.sourceReason(
                      pathsFor(
                        selected.includes(task.id) ? selected : [task.id],
                      ),
                    ),
                  children: mediaHandoffTargets.map((target) => {
                    const issue = handoff.reason(
                      target,
                      pathsFor(
                        selected.includes(task.id) ? selected : [task.id],
                      ),
                    );
                    return {
                      key: `handoff-${target}`,
                      disabled: !!issue,
                      label: issue
                        ? `${t(`mhTarget_${target}`)} · ${t(issue)}`
                        : t(`mhTarget_${target}`),
                    };
                  }),
                },
                ...(filter === DownloadFilter.done && !isWeb
                  ? [
                      {
                        key: "trim",
                        label: t("trSendToTrim"),
                        disabled:
                          busy ||
                          (selected.includes(task.id)
                            ? selected.length !== 1
                            : false) ||
                          task.status !== "success" ||
                          !task.exists,
                      },
                    ]
                  : []),
                ...(filter === DownloadFilter.done && !isWeb
                  ? [
                      {
                        key: "convert",
                        label: t("c11SendToConverter"),
                        disabled:
                          busy ||
                          !(
                            selected.includes(task.id) ? selectedTasks : [task]
                          ).some(
                            (item) => item.status === "success" && item.exists,
                          ),
                        children: conversionMenu,
                      },
                    ]
                  : []),
                {
                  key: "start",
                  label: t("v4Start"),
                  disabled:
                    busy ||
                    !(selected.includes(task.id)
                      ? canBulkStart
                      : canStart(task.status)),
                },
                {
                  key: "stop",
                  label: t("v4Stop"),
                  disabled:
                    busy ||
                    !(selected.includes(task.id)
                      ? canBulkStop
                      : canStop(task.status)),
                },
                {
                  key: "remove",
                  label: t("v4Remove"),
                  danger: true,
                  disabled:
                    busy ||
                    !(selected.includes(task.id)
                      ? canBulkRemove
                      : canRemove(task.status)),
                },
              ],
              onClick: ({ key }) => {
                if (key.startsWith("handoff-")) {
                  if (!running.current)
                    void handoff.send(
                      key.slice(8) as MediaHandoffTarget,
                      pathsFor(contextIds.current),
                    );
                } else if (key.startsWith("convert-"))
                  void sendToConverter(
                    contextIds.current,
                    key.slice(8) as ConversionMode,
                  );
                else if (key === "trim") void sendToTrim(contextIds.current);
                else if (key === "remove") remove(contextIds.current);
                else void run(contextIds.current, key as "start" | "stop");
              },
            }}
          >
            <div
              onContextMenu={() => {
                contextIds.current = selected.includes(task.id)
                  ? selected
                  : [task.id];
                setSelected(contextIds.current);
              }}
            >
              <MediaTaskRow
                task={task}
                handoffPaths={pathsFor(
                  selected.includes(task.id) ? selected : [task.id],
                )}
                handoffDisabledReason={busy ? "mhSending" : undefined}
                selected={selected.includes(task.id)}
                refresh={refresh}
                onTrim={
                  filter === DownloadFilter.done && !isWeb
                    ? () =>
                        void sendToTrim(
                          selected.includes(task.id) ? selected : [task.id],
                        )
                    : undefined
                }
                onConvert={
                  filter === DownloadFilter.done && !isWeb
                    ? (mode) =>
                        void sendToConverter(
                          selected.includes(task.id) ? selected : [task.id],
                          mode,
                        )
                    : undefined
                }
                onSelect={(event) => {
                  setSelected(
                    selectTaskIds(
                      selected,
                      ids,
                      task.id,
                      event,
                      anchor.current,
                    ),
                  );
                  if (!event.shiftKey) anchor.current = task.id;
                }}
                onToggle={() => {
                  setSelected((current) =>
                    current.includes(task.id)
                      ? current.filter((value) => value !== task.id)
                      : [...current, task.id],
                  );
                  anchor.current = task.id;
                }}
                onRemove={() =>
                  remove(selected.includes(task.id) ? selected : [task.id])
                }
              />
            </div>
          </Dropdown>
        ))}
      </div>
      <footer className="v4-pagination">
        <span>{t("v4Total", { count: total })}</span>
        <select
          aria-label={t("v4PageSize")}
          value={pageSize}
          onChange={(event) => {
            setPageSize(Number(event.target.value));
            setPage(1);
          }}
        >
          {[20, 50, 100].map((value) => (
            <option key={value} value={value}>
              {value} / {t("v4Page")}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="wb-secondary"
          disabled={page <= 1}
          onClick={() => setPage((value) => value - 1)}
        >
          {t("v4Previous")}
        </button>
        <span>
          {page} / {pages}
        </span>
        <button
          type="button"
          className="wb-secondary"
          disabled={page >= pages}
          onClick={() => setPage((value) => value + 1)}
        >
          {t("v4Next")}
        </button>
      </footer>
      <DownloadForm
        id={id}
        ref={form}
        destroyOnClose
        onConfirm={() => void refresh()}
      />
    </div>
  );
}
