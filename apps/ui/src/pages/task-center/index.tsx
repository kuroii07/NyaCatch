import { memo, useCallback, useEffect, useRef, useState } from "react";
import { App, Dropdown } from "antd";
import useSWR, { useSWRConfig } from "swr";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { ListChecks, Play, RefreshCw, Square, Trash2 } from "lucide-react";
import {
  centerKinds,
  getCenterDetail,
  getCenterTasks,
  type CenterTask,
  type CenterState,
} from "@/api/task-center";
import {
  startDownload,
  stopDownload,
  deleteDownloadTask,
} from "@/api/download-task";
import {
  getConversionsKey,
  startConversion,
  stopConversion,
  deleteConversion,
} from "@/api/conversion";
import { useAppStore } from "@/store/app";
import { useMediaTaskEvents } from "@/hooks/use-media-task-events";
import {
  centerListKey,
  centerDetailKey,
  isDownloadList,
} from "@/api/task-cache";

import { TaskProgress, TaskState } from "./task-status";
import {
  centerPollInterval,
  canAct,
  selectKeys,
  taskKey,
  type TaskAction,
} from "./model";
import { ResultDetail } from "./result-detail";
import "./task-center.css";

const states: CenterState[] = [
  "waiting",
  "running",
  "stopped",
  "failed",
  "done",
  "unknown",
];
// CenterTask fields are primitives. Polling replaces row objects even when
// only one conversion's progress changed.
const TaskSummary = memo(function TaskSummary(row: CenterTask) {
  const { t } = useTranslation();
  return (
    <>
      <div className="tc-row-info">
        <strong title={row.name || row.path}>
          {row.name || row.path || `#${row.id}`}
        </strong>
        <span>
          {t(`tcKind_${row.kind}`)} · #{row.id}
          {row.outputFormat ? ` · ${row.outputFormat.toUpperCase()}` : ""}
        </span>
        <small>
          {row.createdDate ? new Date(row.createdDate).toLocaleString() : "—"}
        </small>
        <TaskProgress task={row} />
      </div>
      <TaskState task={row} />
    </>
  );
});

export default function TaskCenterPage() {
  const { t } = useTranslation(),
    { message, modal } = App.useApp(),
    { mutate: mutateCache } = useSWRConfig();
  const local = useAppStore((s) => s.local);
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get("search") || "");
  const kind = params.get("kind") || "",
    state = params.get("state") || "",
    search = params.get("search") || "",
    path = params.get("path") || "";
  const page = Math.max(1, Math.min(1000000, Number(params.get("page")) || 1));
  const [selected, setSelected] = useState<string[]>([]),
    [focused, setFocused] = useState<string>(),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const reloading = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [failures, setFailures] = useState<
    { key: string; name: string; error: string }[]
  >([]);
  const anchor = useRef<string>(undefined),
    contextKeys = useRef<string[]>([]),
    locked = useRef(false);
  const [intervalMs, setIntervalMs] = useState(30000);
  const { data, error, isLoading, mutate } = useSWR(
    [centerListKey, kind, state, search, path, page, local],
    () =>
      getCenterTasks({
        kind,
        state,
        search,
        path,
        current: page,
        pageSize: 40,
      }),
    { refreshInterval: intervalMs, keepPreviousData: false },
  );
  // SWR evaluates functional intervals only at the next tick. Reschedule immediately after starting work.
  useEffect(() => setIntervalMs(centerPollInterval(data)), [data]);
  const refreshOnEvent = useCallback(() => {
    // A short transfer may finish while the action refresh is still in flight.
    if (!locked.current || reloading.current) void mutate();
  }, [mutate]);
  const cancelEventRefresh = useMediaTaskEvents(refreshOnEvent);
  const selectedKeys = new Set(selected);
  const tasks = data?.list || [],
    keys = tasks.map(taskKey),
    active = tasks.find((v) => taskKey(v) === focused),
    targets = tasks.filter((v) => selectedKeys.has(taskKey(v)));
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 40));
  const scope = JSON.stringify([kind, state, search, path, page]);
  useEffect(() => {
    setSelected([]);
    setFocused(undefined);
    anchor.current = undefined;
    setFailures([]);
  }, [scope]);
  useEffect(() => {
    setInput(search);
  }, [search]);
  useEffect(() => {
    if (data && page > pages) {
      const next = new URLSearchParams(params);
      next.set("page", String(pages));
      setParams(next, { replace: true });
    }
  }, [data, page, pages, params, setParams]);
  useEffect(() => {
    if (!data) return;
    const available = new Set(data.list.map(taskKey));
    setSelected((old) =>
      old.every((key) => available.has(key))
        ? old
        : old.filter((key) => available.has(key)),
    );
    setFocused((old) => (old && available.has(old) ? old : undefined));
  }, [data]);
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }
  async function refresh(afterAction = false) {
    if (reloading.current) return;
    reloading.current = true;
    cancelEventRefresh();
    setRefreshing(true);
    try {
      // Refresh the visible list once. A changed status already switches the detail key.
      const updated = await mutate();
      const same =
        active && updated?.list.find((row) => taskKey(row) === taskKey(active));
      if (
        same &&
        active &&
        same.status === active.status &&
        same.outputPath === active.outputPath
      ) {
        setRevision((n) => n + 1);
        await mutateCache([
          centerDetailKey,
          taskKey(active),
          active.status,
          active.outputPath,
        ]);
        if (active.source === "download" && active.status === "failed")
          await mutateCache(["center-log", active.id]);
      }
      if (afterAction)
        await mutateCache(
          (key) =>
            isDownloadList(key) ||
            (Array.isArray(key) && key[0] === getConversionsKey),
        );
    } finally {
      reloading.current = false;
      setRefreshing(false);
    }
  }
  function choose(
    task: CenterTask,
    e: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
    toggle = false,
  ) {
    if (locked.current) return;
    const key = taskKey(task);
    setSelected((old) =>
      selectKeys(keys, old, key, anchor.current, {
        ctrl: e.ctrlKey || e.metaKey,
        shift: e.shiftKey,
        toggle,
      }),
    );
    if (!e.shiftKey) anchor.current = key;
    setFocused(key);
  }
  async function run(action: TaskAction, requested: string[]) {
    if (locked.current || reloading.current) return;
    locked.current = true;
    setBusy(true);
    setFailures([]);
    const rows = tasks.filter((row) => requested.includes(taskKey(row))),
      eligible = rows.filter((row) => canAct(row, action));
    try {
      const outcomes = await Promise.allSettled(
        eligible.map(async (row) => {
          // A polling snapshot is not authorization: reread status just before using the original service.
          const fresh = await getCenterDetail(row);
          if (!canAct({ ...row, status: fresh.status }, action))
            throw Error(t("tcState_unknown"));
          const calls =
            row.source === "download"
              ? {
                  start: startDownload,
                  stop: stopDownload,
                  remove: deleteDownloadTask,
                }
              : {
                  start: startConversion,
                  stop: stopConversion,
                  remove: deleteConversion,
                };
          await calls[action](row.id);
        }),
      );
      const failed = outcomes.flatMap((outcome, i) =>
        outcome.status === "rejected"
          ? [
              {
                key: taskKey(eligible[i]),
                name: eligible[i].name || `#${eligible[i].id}`,
                error: String(
                  outcome.reason instanceof Error
                    ? outcome.reason.message
                    : outcome.reason,
                ),
              },
            ]
          : [],
      );
      setFailures(failed);
      setSelected(action === "remove" ? failed.map((f) => f.key) : requested);
      message[failed.length ? "warning" : "success"](
        failed.length
          ? t("tcPartial", { count: failed.length })
          : t("tcApplied", {
              count: eligible.length,
              skipped: requested.length - eligible.length,
            }),
      );
      await refresh(true);
    } catch (e) {
      message.error(e instanceof Error ? e.message : t("tcLoadError"));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function act(action: TaskAction, requested = selected) {
    const eligible = tasks.filter(
      (row) => requested.includes(taskKey(row)) && canAct(row, action),
    );
    if (!eligible.length || locked.current) return;
    if (action === "remove")
      modal.confirm({
        title: t("tcRemove"),
        content: t("tcRemoveConfirm", { count: eligible.length }),
        okText: t("tcRemove"),
        cancelText: t("cancel"),
        okButtonProps: { danger: true },
        onOk: () => run(action, requested),
      });
    else void run(action, requested);
  }
  const controls = [
    ["start", "tcRetry", Play],
    ["stop", "tcStop", Square],
    ["remove", "tcRemove", Trash2],
  ] as const;
  const menuItems = controls.map(([action, label]) => ({
    key: action,
    label: t(label),
    disabled: busy || refreshing || !targets.some((row) => canAct(row, action)),
  }));
  const tool =
    active?.kind === "download"
      ? "/queue"
      : ["video", "audio", "image"].includes(active?.kind || "")
        ? "/converter"
        : `/${active?.kind}`;
  return (
    <div className="wb-page tc-page" data-testid="task-center-page">
      <header className="wb-page-heading">
        <div>
          <h1>
            <ListChecks size={24} />
            {t("tcTitle")}
          </h1>
          <p>{t("tcSubtitle")}</p>
        </div>
        <button
          type="button"
          className="wb-secondary"
          data-testid="center-refresh"
          disabled={busy || refreshing}
          aria-busy={refreshing}
          onClick={() =>
            void refresh().catch(() => message.error(t("tcLoadError")))
          }
        >
          <RefreshCw size={16} />
          {t("cReload")}
        </button>
      </header>
      <div className="tc-filters">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            filter("search", input);
          }}
        >
          <input
            aria-label={t("tcSearch")}
            placeholder={t("tcSearch")}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={150}
          />
          <button className="wb-secondary" type="submit">
            {t("tcSearchAction")}
          </button>
        </form>
        <select
          aria-label={t("tcAllKinds")}
          data-testid="center-kind"
          value={kind}
          onChange={(e) => filter("kind", e.target.value)}
        >
          <option value="">{t("tcAllKinds")}</option>
          {centerKinds.map((k) => (
            <option key={k} value={k}>
              {t(`tcKind_${k}`)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("tcAllStates")}
          data-testid="center-state"
          value={state}
          onChange={(e) => filter("state", e.target.value)}
        >
          <option value="">{t("tcAllStates")}</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {t(`tcState_${s}`)}
            </option>
          ))}
        </select>
      </div>
      {path && (
        <div className="tc-path-filter">
          <span className="tc-path" title={path}>
            {path}
          </span>
          <button
            type="button"
            className="wb-secondary"
            onClick={() => filter("path", "")}
          >
            {t("tcClearRelated")}
          </button>
          <small>{t("tcRelatedNote")}</small>
        </div>
      )}
      <div className="tc-toolbar" aria-busy={busy}>
        <label>
          <input
            type="checkbox"
            aria-label={t("tcSelectPage")}
            disabled={!tasks.length || busy}
            ref={(box) => {
              if (box)
                box.indeterminate =
                  targets.length > 0 && targets.length < tasks.length;
            }}
            checked={!!tasks.length && keys.every((k) => selectedKeys.has(k))}
            onChange={(e) => setSelected(e.target.checked ? keys : [])}
          />
          {t("tcSelected", { count: targets.length })}
        </label>
        {controls.map(([action, label, Icon]) => (
          <button
            key={action}
            type="button"
            className="wb-secondary"
            data-testid={`center-${action}`}
            disabled={
              busy ||
              refreshing ||
              !targets.some((task) => canAct(task, action))
            }
            onClick={() => act(action)}
          >
            <Icon size={14} />
            {t(label)}
            {targets.length > 1 &&
              " (" + targets.filter((row) => canAct(row, action)).length + ")"}
          </button>
        ))}
        <small>{t("tcSelectionHint")}</small>
      </div>
      {!!failures.length && (
        <details className="tc-errors">
          <summary>{t("tcPartial", { count: failures.length })}</summary>
          {failures.map((f) => (
            <p key={f.key}>
              {f.name}: {f.error}
            </p>
          ))}
        </details>
      )}
      <div className="tc-split">
        <section className="tc-list-panel" aria-label={t("tcTitle")}>
          <div
            ref={listRef}
            role="listbox"
            aria-label={t("tcTitle")}
            aria-multiselectable="true"
            className="tc-list"
            data-testid="center-list"
            aria-busy={isLoading}
          >
            {error ? (
              <p role="alert">{t("tcLoadError")}</p>
            ) : isLoading ? (
              <p role="status">{t("cLoading")}</p>
            ) : !tasks.length ? (
              <div className="tc-empty">
                <ListChecks size={32} />
                <p>{t("tcEmpty")}</p>
              </div>
            ) : null}
            {!error &&
              tasks.map((row, index) => {
                const key = taskKey(row);
                return (
                  <Dropdown
                    key={key}
                    trigger={["contextMenu"]}
                    menu={{
                      items: menuItems,
                      onClick: ({ key: actionKey }) =>
                        act(actionKey as TaskAction, contextKeys.current),
                    }}
                  >
                    <article
                      className={`tc-row${selectedKeys.has(key) ? " is-selected" : ""}${focused === key ? " is-focused" : ""}`}
                      data-testid={`center-row-${key}`}
                      role="option"
                      aria-selected={selectedKeys.has(key)}
                      tabIndex={
                        (active ? taskKey(active) : keys[0]) === key ? 0 : -1
                      }
                      aria-label={t("tcSelectTask", {
                        name: row.name || row.path || `#${row.id}`,
                      })}
                      onClick={(e) => choose(row, e)}
                      onKeyDown={(e) => {
                        if (locked.current) return;
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          choose(row, e, e.key === " ");
                        } else if (
                          ["ArrowUp", "ArrowDown", "Home", "End"].includes(
                            e.key,
                          )
                        ) {
                          e.preventDefault();
                          const next =
                            e.key === "Home"
                              ? 0
                              : e.key === "End"
                                ? tasks.length - 1
                                : index + (e.key === "ArrowDown" ? 1 : -1);
                          if (!tasks[next]) return;
                          if (e.shiftKey && !anchor.current)
                            anchor.current = key;
                          choose(tasks[next], e);
                          const target =
                            listRef.current?.querySelectorAll<HTMLElement>(
                              ".tc-row",
                            )[next];
                          target?.focus({ preventScroll: true });
                          target?.scrollIntoView({ block: "nearest" });
                        }
                      }}
                      onContextMenu={() => {
                        if (locked.current) return;
                        const next = selectedKeys.has(key) ? selected : [key];
                        setSelected(next);
                        setFocused(key);
                        contextKeys.current = next;
                        anchor.current = key;
                      }}
                    >
                      <input
                        type="checkbox"
                        tabIndex={-1}
                        aria-label={t("tcSelectTask", {
                          name: row.name || row.path || `#${row.id}`,
                        })}
                        checked={selectedKeys.has(key)}
                        disabled={busy}
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          choose(row, e.nativeEvent as MouseEvent, true)
                        }
                      />
                      <TaskSummary {...row} />
                    </article>
                  </Dropdown>
                );
              })}
          </div>
          <nav className="tc-pagination" aria-label={t("tcTitle")}>
            <button
              type="button"
              className="wb-secondary"
              disabled={page <= 1 || busy}
              onClick={() => filter("page", String(page - 1))}
            >
              {t("cPrevious")}
            </button>
            <span>
              {page} / {pages} · {data?.total || 0}
            </span>
            <button
              type="button"
              className="wb-secondary"
              disabled={page >= pages || busy}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("page", String(page + 1));
                setParams(next);
              }}
            >
              {t("cNext")}
            </button>
          </nav>
        </section>
        <aside
          className="tc-detail"
          key={focused}
          aria-label={t("tcResult")}
          data-testid="center-detail"
        >
          {active ? (
            <>
              <div className="tc-detail-tools">
                <span className={"tc-state is-" + active.state}>
                  {t("tcState_" + active.state)}
                </span>
                <Link className="wb-secondary" to={tool}>
                  {t("tcOpenTool")}
                </Link>
              </div>
              <ResultDetail
                task={active}
                onStop={() => act("stop", [taskKey(active)])}
                revision={revision}
                onRelated={(value) => {
                  const next = new URLSearchParams();
                  next.set("path", value);
                  setParams(next);
                }}
                onRetry={() => act("start", [taskKey(active)])}
                busy={busy || refreshing}
              />
            </>
          ) : (
            <div className="tc-empty">
              <ListChecks size={32} />
              <p>{t("tcPick")}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
