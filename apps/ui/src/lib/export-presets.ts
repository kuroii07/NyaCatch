import type { LocalFileCheck } from "@mediago/shared-common";
import type { CompressionEncoders } from "../api/conversion";
import {
  bitratesForFormat,
  canSelectVideoSize,
  videoSizeLimit,
  type ConversionMode,
  type ConversionQuality,
} from "../pages/converter-page/converter-model";
import {
  createConverterWorkspace,
  decodeConverterWorkspace,
  type ConverterWorkspace,
} from "../pages/converter-page/converter-workspace";
import {
  createCompressionDraft,
  decodeCompressionDraft,
  compressionEncoderProblem,
  compressionFileProblem,
  type CompressionDraft,
  type CompressionSettings,
} from "../pages/compress-page/compress-model";
import {
  captureFrameRates,
  createCaptureDraft,
  decodeCaptureDraft,
  type CaptureDraft,
} from "../pages/capture-page/capture-model";

export const EXPORT_PRESETS_KEY = "nyacatch-export-presets-v1";
export const MAX_PRESETS = 100;
export const MAX_PRESET_BYTES = 256 * 1024;
export const MAX_PRESET_NAME = 80;
type CompressionParameters = Required<
  Omit<CompressionSettings, "directory" | "customDirectory">
>;
export type ExportRecipe =
  | {
      kind: ConversionMode;
      parameters: {
        format: string;
        quality: ConversionQuality;
        maxEdge: number;
        audioBitrate: number;
      };
    }
  | { kind: "compress"; parameters: CompressionParameters }
  | { kind: "frame"; parameters: Pick<CaptureDraft, "format" | "quality"> }
  | {
      kind: "gif";
      parameters: Pick<CaptureDraft, "quality" | "maxEdge" | "fps" | "loop">;
    };
export type ExportPreset = ExportRecipe & { id: string; name: string };
export interface ExportPresetDocument {
  version: 1;
  presets: ExportPreset[];
}

export class ExportPresetError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "ExportPresetError";
  }
}
function fail(code = "epInvalid"): never {
  throw new ExportPresetError(code);
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail();
  return value as Record<string, unknown>;
}
function exact(value: unknown, keys: string[]) {
  const object = record(value);
  if (
    Object.keys(object).length !== keys.length ||
    keys.some((key) => !Object.prototype.hasOwnProperty.call(object, key))
  )
    fail();
  return object;
}
const qualityValid = (value: unknown) =>
  ["high", "medium", "low"].includes(value as string);
const nameKey = (name: string) => name.normalize("NFKC").toLocaleLowerCase();
export function presetName(value: string) {
  const name = value.trim();
  if (
    !name ||
    name.length > MAX_PRESET_NAME ||
    Array.from(name).some(
      (character) =>
        character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  )
    fail("epNameInvalid");
  return name;
}

// The draft decoders also protect compatibility. Check their success marker and
// exact parameters: a decoder's fallback/default must never validate an import.
export function validateExportRecipe(input: unknown): ExportRecipe {
  const value = exact(input, ["kind", "parameters"]);
  const kind = value.kind;
  const p = record(value.parameters);
  if (kind === "video" || kind === "audio" || kind === "image") {
    exact(p, ["format", "quality", "maxEdge", "audioBitrate"]);
    const draft = createConverterWorkspace();
    draft.formats[kind] = p.format as string;
    draft.qualities[kind] = p.quality as ConversionQuality;
    draft.settings[kind] = {
      ...draft.settings[kind],
      maxEdge: p.maxEdge as number,
      audioBitrate: p.audioBitrate as number,
    };
    try {
      decodeConverterWorkspace(JSON.stringify(draft));
    } catch {
      fail();
    }
    if (
      kind === "audio"
        ? p.maxEdge !== 0 ||
          (p.audioBitrate !== 0 &&
            !bitratesForFormat(p.format as string).includes(
              p.audioBitrate as number,
            ))
        : p.audioBitrate !== 0
    )
      fail();
  } else if (kind === "compress") {
    exact(p, [
      "encoder",
      "cq",
      "rateMode",
      "targetMB",
      "codec",
      "crf",
      "preset",
      "format",
      "maxEdge",
      "fps",
      "audio",
      "bitrate",
    ]);
    const draft = createCompressionDraft();
    draft.settings = { ...draft.settings, ...p } as CompressionSettings;
    const decoded = decodeCompressionDraft(JSON.stringify(draft));
    if (
      decoded.locked ||
      Object.entries(p).some(
        ([key, val]) =>
          decoded.settings[key as keyof CompressionSettings] !== val,
      )
    )
      fail();
  } else if (kind === "frame" || kind === "gif") {
    exact(
      p,
      kind === "frame"
        ? ["format", "quality"]
        : ["quality", "maxEdge", "fps", "loop"],
    );
    const draft = { ...createCaptureDraft(), ...p, mode: kind } as CaptureDraft;
    const decoded = decodeCaptureDraft(JSON.stringify(draft));
    if (
      !qualityValid(p.quality) ||
      decoded.locked ||
      (kind === "gif" &&
        !captureFrameRates.includes(
          p.fps as (typeof captureFrameRates)[number],
        )) ||
      Object.entries(p).some(
        ([key, val]) => decoded[key as keyof CaptureDraft] !== val,
      )
    )
      fail();
  } else fail();
  return JSON.parse(JSON.stringify(input)) as ExportRecipe;
}
export function decodeExportPresets(text: string): ExportPresetDocument {
  if (new TextEncoder().encode(text).length > MAX_PRESET_BYTES)
    fail("epTooLarge");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    fail();
  }
  const doc = exact(raw, ["version", "presets"]);
  if (doc.version !== 1) fail("epVersion");
  if (!Array.isArray(doc.presets) || doc.presets.length > MAX_PRESETS)
    fail("epCount");
  const ids = new Set<string>(),
    names = new Set<string>();
  const presets = doc.presets.map((entry: unknown) => {
    const item = exact(entry, ["id", "name", "kind", "parameters"]);
    if (
      typeof item.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id) ||
      ids.has(item.id)
    )
      fail();
    if (typeof item.name !== "string" || presetName(item.name) !== item.name)
      fail("epNameInvalid");
    const recipe = validateExportRecipe({
      kind: item.kind,
      parameters: item.parameters,
    });
    const key = `${recipe.kind}:${nameKey(item.name)}`;
    if (names.has(key)) fail("epNameExists");
    ids.add(item.id);
    names.add(key);
    return {
      kind: recipe.kind,
      parameters: recipe.parameters,
      id: item.id,
      name: item.name,
    } as ExportPreset;
  });
  return { version: 1, presets };
}
export function encodeExportPresets(doc: ExportPresetDocument) {
  const text = JSON.stringify(
    decodeExportPresets(JSON.stringify(doc)),
    null,
    2,
  );
  if (new TextEncoder().encode(text).length > MAX_PRESET_BYTES)
    fail("epTooLarge");
  return text;
}
export function addExportPreset(
  doc: ExportPresetDocument,
  recipe: ExportRecipe,
  name: string,
  id: string = crypto.randomUUID(),
): ExportPresetDocument {
  return decodeExportPresets(
    JSON.stringify({
      version: 1,
      presets: [
        ...doc.presets,
        { ...validateExportRecipe(recipe), id, name: presetName(name) },
      ],
    }),
  );
}
export function renameExportPreset(
  doc: ExportPresetDocument,
  id: string,
  name: string,
): ExportPresetDocument {
  if (!doc.presets.some((p) => p.id === id)) fail("epMissing");
  return decodeExportPresets(
    JSON.stringify({
      ...doc,
      presets: doc.presets.map((p) =>
        p.id === id ? { ...p, name: presetName(name) } : p,
      ),
    }),
  );
}
export function updateExportPreset(
  doc: ExportPresetDocument,
  id: string,
  input: ExportRecipe,
): ExportPresetDocument {
  const source = doc.presets.find((preset) => preset.id === id);
  if (!source) fail("epMissing");
  const recipe = validateExportRecipe(input);
  if (source.kind !== recipe.kind) fail("epKind");
  return decodeExportPresets(
    JSON.stringify({
      ...doc,
      presets: doc.presets.map((preset) =>
        preset.id === id
          ? { ...recipe, id: preset.id, name: preset.name }
          : preset,
      ),
    }),
  );
}
export function deleteExportPreset(
  doc: ExportPresetDocument,
  id: string,
): ExportPresetDocument {
  if (!doc.presets.some((p) => p.id === id)) fail("epMissing");
  return { ...doc, presets: doc.presets.filter((p) => p.id !== id) };
}
export function availablePresetName(
  doc: ExportPresetDocument,
  kind: ExportRecipe["kind"],
  name: string,
) {
  const base = presetName(name);
  let next = base,
    n = 2;
  while (
    doc.presets.some(
      (p) => p.kind === kind && nameKey(p.name) === nameKey(next),
    )
  ) {
    const suffix = ` (${n++})`;
    next = base.slice(0, MAX_PRESET_NAME - suffix.length) + suffix;
  }
  return next;
}
export function importSelectedExportPresets(
  current: ExportPresetDocument,
  incoming: ExportPresetDocument,
  ids: string[],
) {
  const parsed = decodeExportPresets(JSON.stringify(incoming));
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !parsed.presets.some((p) => p.id === id))
  )
    fail("epMissing");
  let next = current;
  for (const preset of parsed.presets.filter((p) => ids.includes(p.id))) {
    next = addExportPreset(
      next,
      { kind: preset.kind, parameters: preset.parameters } as ExportRecipe,
      availablePresetName(next, preset.kind, preset.name),
    );
  }
  return next;
}
export async function readExportPresetFile(
  file: { size: number; text(): Promise<string> },
  isCurrent: () => boolean,
) {
  try {
    if (file.size > MAX_PRESET_BYTES) fail("epTooLarge");
    const text = await file.text();
    if (!isCurrent()) return;
    const doc = decodeExportPresets(text);
    if (!doc.presets.length) fail("epMissing");
    return doc;
  } catch (error) {
    if (isCurrent()) throw error;
  }
}

// Snapshots contain only effective output parameters, never workspace identities.
export function converterExportRecipe(
  draft: ConverterWorkspace,
  kind = draft.mode,
): ExportRecipe {
  const s = draft.settings[kind],
    format = draft.formats[kind];
  return validateExportRecipe({
    kind,
    parameters: {
      format,
      quality: draft.qualities[kind],
      maxEdge: kind === "audio" ? 0 : s.maxEdge,
      audioBitrate:
        kind === "audio" && bitratesForFormat(format).includes(s.audioBitrate)
          ? s.audioBitrate
          : 0,
    },
  });
}
export function compressionExportRecipe(draft: CompressionDraft): ExportRecipe {
  const s = draft.settings;
  return validateExportRecipe({
    kind: "compress",
    parameters: {
      encoder: s.encoder || "cpu",
      cq: s.cq ?? 23,
      rateMode: s.rateMode || "quality",
      targetMB: s.targetMB ?? 100,
      codec: s.codec,
      crf: s.crf,
      preset: s.preset,
      format: s.format,
      maxEdge: s.maxEdge,
      fps: s.fps,
      audio: s.audio,
      bitrate: s.bitrate,
    },
  });
}
export function captureExportRecipe(draft: CaptureDraft): ExportRecipe {
  return validateExportRecipe(
    draft.mode === "frame"
      ? {
          kind: "frame",
          parameters: { format: draft.format, quality: draft.quality },
        }
      : {
          kind: "gif",
          parameters: {
            quality: draft.quality,
            maxEdge: draft.maxEdge,
            fps: draft.fps,
            loop: draft.loop,
          },
        },
  );
}
function checkSize(
  edge: number,
  paths: string[],
  files: LocalFileCheck[],
  checking = false,
) {
  if (!paths.length) return;
  if (
    !canSelectVideoSize(
      edge,
      checking ? undefined : videoSizeLimit(paths, files),
    )
  )
    fail("c123SizeBlocked");
}
export function applyConverterExportRecipe(
  draft: ConverterWorkspace,
  input: ExportRecipe,
  files: LocalFileCheck[],
  busy = false,
  checking = false,
): ConverterWorkspace {
  if (busy || draft.submission !== "idle") fail("epLocked");
  const recipe = validateExportRecipe(input);
  if (
    recipe.kind !== draft.mode ||
    !(
      recipe.kind === "video" ||
      recipe.kind === "audio" ||
      recipe.kind === "image"
    )
  )
    fail("epKind");
  const { kind, parameters: p } = recipe;
  if (kind === "video")
    checkSize(p.maxEdge, draft.drafts[kind], files, checking);
  return {
    ...draft,
    formats: { ...draft.formats, [kind]: p.format },
    qualities: { ...draft.qualities, [kind]: p.quality },
    settings: {
      ...draft.settings,
      [kind]: {
        ...draft.settings[kind],
        maxEdge: p.maxEdge,
        audioBitrate: p.audioBitrate,
      },
    },
  };
}
export function applyCompressionExportRecipe(
  draft: CompressionDraft,
  input: ExportRecipe,
  files: LocalFileCheck[],
  encoders?: CompressionEncoders,
  busy = false,
  checking = false,
  encoderChecking = false,
): CompressionDraft {
  if (busy || draft.locked) fail("epLocked");
  const recipe = validateExportRecipe(input);
  if (recipe.kind !== "compress") fail("epKind");
  const settings = { ...draft.settings, ...recipe.parameters };
  const problem = compressionEncoderProblem(
    settings,
    encoders,
    encoderChecking,
  );
  if (problem) fail(problem);
  checkSize(settings.maxEdge, draft.paths, files, checking);
  // Probe failures and incompatible audio/size budgets reject the whole apply.
  if (draft.paths.length) {
    if (checking) fail("c11Checking");
    for (const path of draft.paths) {
      const issue = compressionFileProblem(
        files.find((f) => f.path === path),
        settings,
      );
      if (issue) fail(issue);
    }
  }
  return { ...draft, settings };
}
export function applyCaptureExportRecipe(
  draft: CaptureDraft,
  input: ExportRecipe,
  files: LocalFileCheck[],
  busy = false,
  checking = false,
): CaptureDraft {
  if (busy || draft.locked) fail("epLocked");
  const recipe = validateExportRecipe(input);
  if (recipe.kind !== "frame" && recipe.kind !== "gif") fail("epKind");
  if (recipe.kind === "gif")
    checkSize(
      recipe.parameters.maxEdge,
      draft.path ? [draft.path] : [],
      files,
      checking,
    );
  return { ...draft, mode: recipe.kind, ...recipe.parameters };
}

export interface PresetStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export function createExportPresetRepository(storage: PresetStorage) {
  const listeners = new Set<() => void>();
  let hadStoredDocument = false;
  function readRaw() {
    let raw: string | null;
    try {
      raw = storage.getItem(EXPORT_PRESETS_KEY);
    } catch {
      fail("epReadFailed");
    }
    if (raw === null && hadStoredDocument) fail("epStorageMissing");
    return raw;
  }
  function parse(raw: string | null): ExportPresetDocument {
    const doc: ExportPresetDocument =
      raw === null ? { version: 1, presets: [] } : decodeExportPresets(raw);
    if (raw !== null) hadStoredDocument = true;
    return doc;
  }
  return {
    read(): ExportPresetDocument {
      return parse(readRaw());
    },
    check(expected: ExportPresetDocument) {
      const current = parse(readRaw());
      if (encodeExportPresets(current) !== encodeExportPresets(expected))
        fail("epStorageChanged");
      return current;
    },
    update(
      change: (current: ExportPresetDocument) => ExportPresetDocument,
      expected?: ExportPresetDocument,
    ) {
      // Read again immediately before writing: stale components cannot overwrite
      // a sibling's edits, or replace corrupt data with an empty collection.
      const before = readRaw(),
        current = parse(before);
      if (
        expected &&
        encodeExportPresets(current) !== encodeExportPresets(expected)
      )
        fail("epStorageChanged");
      const doc = decodeExportPresets(JSON.stringify(change(current)));
      const encoded = encodeExportPresets(doc);
      if (readRaw() !== before) fail("epStorageChanged");
      try {
        storage.setItem(EXPORT_PRESETS_KEY, encoded);
      } catch (error) {
        if (error instanceof ExportPresetError) throw error;
        fail("epWriteFailed");
      }
      hadStoredDocument = true;
      for (const listener of listeners) listener();
      return doc;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
function createBrowserRepository() {
  const repository = createExportPresetRepository({
    getItem: (key) => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
  });
  return {
    ...repository,
    async transact(
      change: (current: ExportPresetDocument) => ExportPresetDocument,
      expected: ExportPresetDocument,
    ) {
      // Same-origin tabs serialize read/check/write under one lock. Keep a stale
      // modal's expected document so a concurrent edit requires explicit retry.
      if (!navigator.locks?.request) fail("epStorageLockUnavailable");
      return navigator.locks.request(EXPORT_PRESETS_KEY, () =>
        repository.update(change, expected),
      );
    },
  };
}
let browserRepository: ReturnType<typeof createBrowserRepository> | undefined;
export function getExportPresetRepository() {
  // Access is deferred so unavailable localStorage becomes a visible read error.
  return (browserRepository ??= createBrowserRepository());
}
