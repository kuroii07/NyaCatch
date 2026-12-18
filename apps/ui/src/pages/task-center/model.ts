import { canStart, canStop, canRemove } from "../tasks-page/task-selection";
import type { CenterTask } from "../../api/task-center";
import type { Conversion } from "@mediago/shared-common";
import type { MediaHandoffTarget } from "../../lib/media-handoff";

export const taskKey = (task: Pick<CenterTask, "source" | "id">) =>
  `${task.source}:${task.id}`;
export type TaskAction = "start" | "stop" | "remove";
export function canAct(
  task: Pick<CenterTask, "source" | "status">,
  action: TaskAction,
) {
  if (task.source === "download") {
    return { start: canStart, stop: canStop, remove: canRemove }[action](
      task.status,
    );
  }
  if (action === "stop") return task.status === "converting";
  if (task.status === "done") return action === "remove";
  return task.status === "pending" || task.status === "failed";
}
export function selectKeys(
  keys: string[],
  selected: string[],
  key: string,
  anchor: string | undefined,
  modifiers: { ctrl?: boolean; shift?: boolean; toggle?: boolean },
) {
  if (!keys.includes(key)) return selected;
  if (modifiers.shift && anchor && keys.includes(anchor)) {
    const a = keys.indexOf(anchor),
      b = keys.indexOf(key),
      range = keys.slice(Math.min(a, b), Math.max(a, b) + 1);
    return modifiers.ctrl
      ? Array.from(new Set([...selected, ...range]))
      : range;
  }
  if (modifiers.ctrl || modifiers.toggle)
    return selected.includes(key)
      ? selected.filter((value) => value !== key)
      : [...selected, key];
  return [key];
}
const isOperation = (value: unknown) =>
  !!value && typeof value === "object" && !Array.isArray(value);
export function conversionKind(
  row: Pick<Conversion, "options" | "outputFormat">,
): Exclude<CenterTask["kind"], "download"> {
  const o = row.options;
  if (isOperation(o?.mux)) return "mux";
  if (isOperation(o?.capture)) return "capture";
  if (isOperation(o?.compress)) return "compress";
  if (isOperation(o?.merge)) return "merge";
  if (isOperation(o?.trim)) return "trim";
  if (
    ["mp3", "m4a", "aac", "flac", "wav", "ogg", "opus", "original"].includes(
      (row.outputFormat ?? "").toLowerCase(),
    )
  )
    return "audio";
  return ["png", "jpg", "webp", "bmp"].includes(
    (row.outputFormat ?? "").toLowerCase(),
  )
    ? "image"
    : "video";
}
export function recoveryTarget(
  row: Pick<Conversion, "options" | "outputFormat">,
): MediaHandoffTarget {
  const kind = conversionKind(row);
  return kind === "capture"
    ? (row.outputFormat ?? "").toLowerCase() === "gif"
      ? "gif"
      : "frame"
    : kind;
}
export function conversionInputs(row: Pick<Conversion, "path" | "options">) {
  return row.options?.merge?.paths?.length
    ? row.options.merge.paths
    : row.path
      ? [row.path]
      : [];
}
export function localFailureKind(detail: string) {
  const text = detail.toLowerCase();
  if (
    /no space left|disk full|not enough space|磁盘空间|磁盘已满|磁碟.*滿/.test(
      text,
    )
  )
    return "space";
  if (
    /permission denied|access is denied|access denied|eacces|拒绝访问|权限不足/.test(
      text,
    )
  )
    return "permission";
  if (
    /being used by another process|sharing violation|resource busy|file is in use|另一个进程|占用/.test(
      text,
    )
  )
    return "busy";
  if (
    /nvenc|cuda|nvidia|no capable devices|cannot load.*(nvcuda|nvencode)|gpu/.test(
      text,
    )
  )
    return "gpu";
  if (
    /no such file|cannot find the file|input file (?:is )?unavailable|merge input file (?:is )?unavailable|找不到文件|文件不存在/.test(
      text,
    )
  )
    return "missing";
  if (
    /unsupported.*(codec|format)|not supported.*(codec|container)|could not find tag for codec|unknown encoder|incompatible.*(codec|format)|invalid data found|moov atom not found/.test(
      text,
    )
  )
    return "codec";
  if (
    /cancelled|canceled|context canceled|interrupted|已取消|已中断/.test(text)
  )
    return "interrupted";
  return "unknown";
}

export function centerPollInterval(data?: {
  list: Pick<CenterTask, "state" | "source" | "status">[];
}) {
  if (
    data?.list.some(
      (row) => row.source === "conversion" && row.state === "running",
    )
  )
    return 1500;
  if (
    data?.list.some(
      (row) =>
        row.state === "running" ||
        (row.source === "download" && row.status === "pending"),
    )
  )
    return 3000;
  return 30000;
}
