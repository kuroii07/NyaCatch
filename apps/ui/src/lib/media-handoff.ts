import type { LocalFileCheck } from "@mediago/shared-common";
import {
  addDraftPaths,
  canSelectVideoSize,
  videoSizeLimit,
  filenameForPath,
  formatsForMode,
  type ConversionMode,
} from "../pages/converter-page/converter-model";
import {
  appendConverterDraft,
  type ConverterWorkspace,
} from "../pages/converter-page/converter-workspace";
import { audioInputIssue } from "../pages/converter-page/audio-model";
import {
  captureVideo,
  type CaptureDraft,
} from "../pages/capture-page/capture-model";
import {
  compressionFileProblem,
  type CompressionDraft,
} from "../pages/compress-page/compress-model";
import {
  appendMergeItems,
  mergeMode,
  mergeFormats,
  type MergeDraft,
} from "../pages/merge-page/merge-model";
import type { MuxDraft } from "../pages/mux-page/mux-model";
import {
  formatTrimTime,
  parseTrimTime,
  resetTrimSource,
  type TrimWorkspace,
} from "../pages/trim-page/trim-model";

export const mediaHandoffTargets = [
  "video",
  "audio",
  "image",
  "trim",
  "merge",
  "compress",
  "frame",
  "gif",
  "mux",
] as const;
export type MediaHandoffTarget = (typeof mediaHandoffTargets)[number];
export type HandoffChoice = "append" | "replace" | "cancel";
export interface HandoffOptions {
  /** The pre-0.27 audio shortcut selects lossless extraction for an empty draft. */
  audioShortcut?: boolean;
}
export interface HandoffDrafts {
  video: ConverterWorkspace;
  audio: ConverterWorkspace;
  image: ConverterWorkspace;
  trim: TrimWorkspace;
  merge: MergeDraft;
  compress: CompressionDraft;
  frame: CaptureDraft;
  gif: CaptureDraft;
  mux: MuxDraft;
}
export const pathKey = (path: string) =>
  path.replace(/\//g, "\\").toLowerCase();
export function uniqueHandoffPaths(paths: string[]) {
  const seen = new Set<string>();
  return paths.filter((path) => {
    const key = pathKey(path);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function singleHandoffTarget(target: MediaHandoffTarget) {
  return ["trim", "frame", "gif"].includes(target);
}
export function handoffPaths<K extends MediaHandoffTarget>(
  target: K,
  draft: HandoffDrafts[K],
): string[] {
  switch (target) {
    case "video":
    case "audio":
    case "image":
      return (draft as ConverterWorkspace).drafts[target as ConversionMode];
    case "trim":
    case "frame":
    case "gif":
      return (draft as TrimWorkspace | CaptureDraft).path
        ? [(draft as TrimWorkspace | CaptureDraft).path]
        : [];
    case "merge":
      return (draft as MergeDraft).items.map((item) => item.path);
    default:
      return (draft as CompressionDraft | MuxDraft).paths;
  }
}
export class HandoffError extends Error {}
function fail(key: string): never {
  throw new HandoffError(key);
}

// These are capability checks, never task creation or a change to output settings.
export function handoffFileIssue(
  target: MediaHandoffTarget,
  file?: LocalFileCheck,
  format = "original",
) {
  if (!file?.available) return "mhInvalid";
  if (target === "audio")
    return audioInputIssue(file, format === "original")
      ? "mhInvalid"
      : undefined;
  if (target === "image")
    return file.video &&
      Number.isFinite(file.video.width) &&
      Number.isFinite(file.video.height) &&
      file.video.width > 0 &&
      file.video.height > 0
      ? undefined
      : "mhInvalid";
  if (target === "merge" || target === "trim")
    return Number.isFinite(file.media?.durationMs) &&
      (file.media?.durationMs || 0) > 0 &&
      (file.media?.hasAudio || file.media?.hasVideo)
      ? undefined
      : "mhInvalid";
  return captureVideo(file) &&
    file.video &&
    Number.isFinite(file.video.width) &&
    Number.isFinite(file.video.height) &&
    file.video.width > 0 &&
    file.video.height > 0
    ? undefined
    : "mhInvalid";
}

export function prepareHandoff<K extends MediaHandoffTarget>(
  target: K,
  draft: HandoffDrafts[K],
  incoming: string[],
  choice: HandoffChoice,
  options: HandoffOptions = {},
) {
  if (
    !incoming.length ||
    incoming.some((p) => !p.trim() || p.includes("\0") || p.length > 4096)
  )
    fail("mhInvalid");
  // Check the actual selection before deduplication: a single-source destination
  // must never silently choose the first item of a batch.
  if (singleHandoffTarget(target) && incoming.length !== 1) fail("mhSingle");
  const old = handoffPaths(target, draft),
    added = uniqueHandoffPaths(incoming);
  const base = choice === "replace" ? [] : old;
  const result = addDraftPaths(base, added);
  if (result.excess) fail("mhLimit");
  const paths = singleHandoffTarget(target) ? added : result.paths;
  if (
    !singleHandoffTarget(target) &&
    choice !== "replace" &&
    paths.length === old.length
  )
    fail("mhDuplicate");
  if (target === "mux" && (draft as MuxDraft).mode !== "remux")
    fail("mhMuxMode");
  const extra =
    target === "compress"
      ? paths.flatMap((path) => {
          const binding = (draft as CompressionDraft).subtitles?.[path];
          return binding ? [binding.path] : [];
        })
      : [];
  return {
    paths,
    checks: uniqueHandoffPaths([...paths, ...extra]),
    build(files: LocalFileCheck[]): HandoffDrafts[K] {
      const byPath = new Map(files.map((file) => [pathKey(file.path), file]));
      const selected = paths.map((path) => byPath.get(pathKey(path)));
      const originalShortcut =
        target === "audio" && options.audioShortcut && !old.length;
      const format =
        target === "audio"
          ? originalShortcut
            ? "original"
            : (draft as ConverterWorkspace).formats.audio
          : undefined;
      for (const file of selected)
        if (handoffFileIssue(target, file, format)) fail("mhInvalid");
      if (extra.some((path) => !byPath.get(pathKey(path))?.available))
        fail("mhInvalid");
      let next: unknown;
      if (target === "video" || target === "audio" || target === "image") {
        const current = draft as ConverterWorkspace;
        if (
          (target === "video" || target === "image") &&
          !canSelectVideoSize(
            current.settings[target as ConversionMode].maxEdge,
            videoSizeLimit(paths, selected as LocalFileCheck[]),
          )
        )
          fail("mhSize");
        const updated = appendConverterDraft(
          { ...current, drafts: { ...current.drafts, [target]: paths } },
          target,
          [],
        ).workspace;
        next = originalShortcut
          ? { ...updated, formats: { ...updated.formats, audio: "original" } }
          : updated;
      } else if (target === "merge") {
        const current = draft as MergeDraft,
          mode = mergeMode(selected as LocalFileCheck[]);
        if (!mode) fail("mhInvalid");
        // Preserve deliberately repeated existing clips and their IDs. Only the
        // handoff's incoming paths are deduplicated; the merge editor is unchanged.
        const retained =
          choice === "replace"
            ? { ...current, items: [], activeId: "" }
            : current;
        const additions = paths.slice(retained.items.length);
        const updated = appendMergeItems(retained, additions);
        next = {
          ...updated,
          name:
            current.name ||
            Array.from(filenameForPath(paths[0]).replace(/\.[^.]+$/, ""))
              .slice(0, 70)
              .join("") + "-merged",
          format: mergeFormats[mode].includes(current.format)
            ? current.format
            : mode === "video"
              ? "mp4"
              : "mp3",
        };
      } else if (target === "compress") {
        const current = draft as CompressionDraft;
        if (
          selected.some((file) =>
            compressionFileProblem(file, current.settings),
          )
        )
          fail("mhInvalid");
        next = {
          ...current,
          paths,
          activePath: paths.includes(current.activePath)
            ? current.activePath
            : paths[0],
          subtitles: Object.fromEntries(
            Object.entries(current.subtitles || {}).filter(([path]) =>
              paths.includes(path),
            ),
          ),
        };
      } else if (target === "mux") {
        const current = draft as MuxDraft;
        next = {
          ...current,
          paths,
          activePath: paths.includes(current.activePath)
            ? current.activePath
            : paths[0],
        };
      } else if (target === "trim") {
        const current = draft as TrimWorkspace;
        const updated =
          pathKey(current.path) === pathKey(paths[0])
            ? current
            : resetTrimSource(current, paths[0]);
        const media = selected[0]?.media;
        if (!media) fail("mhInvalid");
        const wantsAudio = formatsForMode("audio").includes(updated.format);
        next = {
          ...updated,
          format: wantsAudio
            ? media.hasAudio
              ? updated.format
              : "mp4"
            : media.hasVideo
              ? updated.format
              : "mp3",
        };
      } else {
        const current = draft as CaptureDraft,
          media = selected[0]?.media;
        if (!media) fail("mhInvalid");
        const duration = media.durationMs;
        const from = parseTrimTime(current.start),
          to = parseTrimTime(current.end);
        const start = from !== undefined && from < duration ? from : 0;
        const end =
          to !== undefined &&
          to > start &&
          to <= duration &&
          to - start <= 30000
            ? to
            : Math.min(duration, start + 3000);
        next = {
          ...current,
          path: paths[0],
          mode: target === "gif" ? "gif" : "frame",
          start: formatTrimTime(start),
          end: formatTrimTime(end),
        };
      }
      return next as HandoffDrafts[K];
    },
  };
}

export interface HandoffPort<T> {
  read: () => { value: T; blocked: boolean };
  save: (update: (value: T) => T) => boolean;
}
// Sequential 20-file batches bound FFprobe concurrency and allow cancellation
// between IPC calls, including drafts with external subtitles.
export async function checkHandoffFiles(
  paths: string[],
  check: (batch: string[]) => Promise<LocalFileCheck[]>,
  assertCurrent: () => void = () => {},
) {
  async function read(index: number): Promise<LocalFileCheck[]> {
    if (index >= paths.length) return [];
    assertCurrent();
    const files = await check(paths.slice(index, index + 20));
    assertCurrent();
    return [...files, ...(await read(index + 20))];
  }
  return read(0);
}
// Every asynchronous boundary is followed by an identity/lock/lifetime check.
// save remains synchronous, as required by the existing Zustand stores.
export async function transactHandoff<K extends MediaHandoffTarget>(options: {
  target: K;
  paths: string[];
  port: HandoffPort<HandoffDrafts[K]>;
  alive: () => boolean;
  choose: (single: boolean) => Promise<HandoffChoice>;
  check: (paths: string[]) => Promise<LocalFileCheck[]>;
  options?: HandoffOptions;
}) {
  const { target, paths, port, alive } = options;
  const initial = port.read();
  if (initial.blocked) fail("mhLocked");
  const assertCurrent = () => {
    if (!alive()) fail("mhCancelled");
    const now = port.read();
    if (now.blocked) fail("mhLocked");
    if (now.value !== initial.value) fail("mhChanged");
  };
  assertCurrent();
  if (singleHandoffTarget(target) && paths.length !== 1) fail("mhSingle");
  const occupied = handoffPaths(target, initial.value).length > 0;
  const choice = occupied
    ? await options.choose(singleHandoffTarget(target))
    : "append";
  if (choice === "cancel") return false;
  assertCurrent();
  const plan = prepareHandoff(
    target,
    initial.value,
    paths,
    choice,
    options.options,
  );
  const files = await checkHandoffFiles(
    plan.checks,
    options.check,
    assertCurrent,
  );
  const next = plan.build(files);
  assertCurrent();
  if (
    !port.save((value) => {
      assertCurrent();
      if (value !== initial.value) fail("mhChanged");
      return next;
    })
  )
    fail("mhStorage");
  return true;
}

export function createHandoffGate() {
  let owner: symbol | undefined;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    busy: () => owner !== undefined,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    acquire() {
      if (owner) return;
      owner = Symbol();
      notify();
      return owner;
    },
    release(ticket: symbol) {
      if (owner === ticket) {
        owner = undefined;
        notify();
      }
    },
  };
}
