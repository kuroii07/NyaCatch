import assert from "node:assert/strict";
import test from "node:test";
import {
  addExportPreset,
  applyCaptureExportRecipe,
  applyCompressionExportRecipe,
  applyConverterExportRecipe,
  availablePresetName,
  captureExportRecipe,
  compressionExportRecipe,
  converterExportRecipe,
  createExportPresetRepository,
  decodeExportPresets,
  deleteExportPreset,
  encodeExportPresets,
  ExportPresetError,
  EXPORT_PRESETS_KEY,
  importSelectedExportPresets,
  MAX_PRESET_BYTES,
  readExportPresetFile,
  renameExportPreset,
  updateExportPreset,
  validateExportRecipe,
  type ExportPresetDocument,
  type ExportRecipe,
} from "./export-presets";
import { createConverterWorkspace } from "../pages/converter-page/converter-workspace";
import { createCompressionDraft } from "../pages/compress-page/compress-model";
import { createCaptureDraft } from "../pages/capture-page/capture-model";
import { exportPresetMessages } from "../i18n/export-presets";

const empty = (): ExportPresetDocument => ({ version: 1, presets: [] });
test("updating parameters retains preset identity and rejects missing or cross-tool replacements", () => {
  const original = addExportPreset(
    empty(),
    {
      kind: "video",
      parameters: {
        format: "mp4",
        quality: "high",
        maxEdge: 0,
        audioBitrate: 0,
      },
    },
    "Keep my name",
    "one",
  );
  const replacement = {
    kind: "video",
    parameters: {
      format: "mkv",
      quality: "medium",
      maxEdge: 1280,
      audioBitrate: 0,
    },
  } as const;
  const next = updateExportPreset(original, "one", replacement);
  assert.equal(next.presets.length, 1);
  assert.equal(next.presets[0].id, "one");
  assert.equal(next.presets[0].name, "Keep my name");
  assert.deepEqual(next.presets[0].parameters, replacement.parameters);
  assert.notDeepEqual(original.presets[0].parameters, replacement.parameters);
  assert.throws(
    () => updateExportPreset(original, "missing", replacement),
    /epMissing/,
  );
  assert.throws(
    () =>
      updateExportPreset(original, "one", {
        kind: "frame",
        parameters: { format: "png", quality: "high" },
      }),
    /epKind/,
  );
});
const video = (): ExportRecipe => ({
  kind: "video",
  parameters: {
    format: "mp4",
    quality: "high",
    maxEdge: 1920,
    audioBitrate: 0,
  },
});
const source = {
  path: "source.mp4",
  available: true,
  video: { width: 1920, height: 1080, durationMs: 8000 },
  media: { hasVideo: true, hasAudio: true, durationMs: 8000 },
  audio: { codec: "aac", sampleRate: 48000, channels: 2 },
};
function code(expected: string) {
  return (error: unknown) =>
    error instanceof ExportPresetError && error.code === expected;
}
function memoryStorage(initial: string | null = null) {
  let raw = initial,
    writes = 0,
    failing = false,
    readFailing = false;
  return {
    getItem(key: string) {
      assert.equal(key, EXPORT_PRESETS_KEY);
      if (readFailing) throw Error("denied");
      return raw;
    },
    setItem(key: string, value: string) {
      assert.equal(key, EXPORT_PRESETS_KEY);
      if (failing) throw Error("quota");
      raw = value;
      writes++;
    },
    get raw() {
      return raw;
    },
    get writes() {
      return writes;
    },
    replace(value: string | null) {
      raw = value;
    },
    failWrite(value: boolean) {
      failing = value;
    },
    failRead(value: boolean) {
      readFailing = value;
    },
  };
}

test("all six kinds round-trip without paths, directories, ranges, subtitles or submission identities", () => {
  const converter = createConverterWorkspace();
  converter.drafts.video = ["C:/private/source.mp4"];
  converter.settings.video.directory = "D:/private-output";
  converter.settings.video.customDirectory = true;
  converter.submission = "unknown";
  const compress = {
    ...createCompressionDraft(),
    paths: ["private"],
    activePath: "private",
    trialSeconds: 20,
    trialId: 18,
    locked: true,
    recentIds: [8],
    subtitles: { private: { path: "secret.srt" } },
  };
  const capture = {
    ...createCaptureDraft(),
    path: "private",
    start: "01:00:00",
    end: "01:00:03",
    name: "secret",
    locked: true,
    recentIds: [12],
    directory: "secret",
  };
  const recipes = [
    converterExportRecipe(converter, "video"),
    converterExportRecipe(converter, "audio"),
    converterExportRecipe(converter, "image"),
    compressionExportRecipe(
      compress as ReturnType<typeof createCompressionDraft>,
    ),
    captureExportRecipe(capture),
    captureExportRecipe({ ...capture, mode: "gif" }),
  ];
  let doc = empty();
  recipes.forEach((recipe, index) => {
    doc = addExportPreset(doc, recipe, `Preset ${index}`, `id-${index}`);
  });
  const serialized = encodeExportPresets(doc);
  assert.deepEqual(decodeExportPresets(serialized), doc);
  assert.equal(doc.presets.length, 6);
  for (const field of [
    "paths",
    "path",
    "directory",
    "outputDir",
    "customDirectory",
    "start",
    "end",
    "subtitles",
    "locked",
    "trialId",
    "recentIds",
    "private",
    "secret",
  ])
    assert.ok(!serialized.includes(`"${field}"`));
});

test("imports reject malformed roots, versions, byte size, counts, unknown fields and duplicate identities", () => {
  const valid = addExportPreset(empty(), video(), "Video", "video");
  for (const invalid of [
    "",
    "{",
    "null",
    "[]",
    JSON.stringify({ ...valid, version: 2 }),
    JSON.stringify({ ...valid, paths: [] }),
    JSON.stringify({ ...valid, presets: [...valid.presets, ...valid.presets] }),
    JSON.stringify({ version: 1, presets: Array(101).fill(valid.presets[0]) }),
    " ".repeat(MAX_PRESET_BYTES + 1),
  ])
    assert.throws(() => decodeExportPresets(invalid), ExportPresetError);
  const unicode = JSON.stringify({
    ...valid,
    padding: "猫".repeat(MAX_PRESET_BYTES / 2),
  });
  assert.throws(() => decodeExportPresets(unicode), code("epTooLarge"));
  for (const field of [
    "path",
    "outputDir",
    "directory",
    "subtitlePath",
    "startMs",
    "locked",
    "recentIds",
    "__proto__",
  ]) {
    const preset = valid.presets[0];
    const parameters = { ...preset.parameters, [field]: "disallowed" };
    assert.throws(
      () =>
        decodeExportPresets(
          JSON.stringify({ version: 1, presets: [{ ...preset, parameters }] }),
        ),
      code("epInvalid"),
    );
  }
});

test("invalid enums and cross-field values never pass through a draft decoder's defaults", () => {
  const compression = compressionExportRecipe(createCompressionDraft());
  const gif = captureExportRecipe({ ...createCaptureDraft(), mode: "gif" });
  for (const patch of [
    { encoder: "amf" },
    { encoder: "nvenc", rateMode: "size" },
    { rateMode: "size", audio: "copy" },
    { codec: "av1" },
    { cq: 0 },
    { crf: NaN },
    { targetMB: 100001 },
    { maxEdge: 1000 },
    { fps: 29.97 },
    { bitrate: 321 },
  ])
    assert.throws(
      () =>
        validateExportRecipe({
          kind: "compress",
          parameters: { ...compression.parameters, ...patch },
        }),
      ExportPresetError,
    );
  for (const patch of [
    { fps: 5 },
    { fps: 15 },
    { loop: "true" },
    { maxEdge: -1 },
    { quality: "best" },
  ])
    assert.throws(
      () =>
        validateExportRecipe({
          kind: "gif",
          parameters: { ...gif.parameters, ...patch },
        }),
      ExportPresetError,
    );
  for (const recipe of [
    { kind: "video", parameters: { ...video().parameters, format: "mp3" } },
    {
      kind: "audio",
      parameters: {
        format: "opus",
        quality: "high",
        maxEdge: 0,
        audioBitrate: 320,
      },
    },
    {
      kind: "audio",
      parameters: {
        format: "original",
        quality: "high",
        maxEdge: 0,
        audioBitrate: 192,
      },
    },
    {
      kind: "audio",
      parameters: {
        format: "wav",
        quality: "high",
        maxEdge: 100,
        audioBitrate: 0,
      },
    },
    { kind: "frame", parameters: { format: "gif", quality: "high" } },
  ])
    assert.throws(() => validateExportRecipe(recipe), ExportPresetError);
});

test("save snapshots use the audio bitrate actually selected by the existing form", () => {
  const draft = createConverterWorkspace();
  draft.formats.audio = "opus";
  draft.settings.audio.audioBitrate = 320;
  assert.equal(
    (
      converterExportRecipe(draft, "audio").parameters as {
        audioBitrate: number;
      }
    ).audioBitrate,
    0,
  );
  draft.settings.audio.audioBitrate = 192;
  assert.equal(
    (
      converterExportRecipe(draft, "audio").parameters as {
        audioBitrate: number;
      }
    ).audioBitrate,
    192,
  );
});

test("rename, duplicate and delete preserve recipes and reject ambiguous names", () => {
  const initial = addExportPreset(empty(), video(), " Video ", "a");
  assert.equal(initial.presets[0].name, "Video");
  const renamed = renameExportPreset(initial, "a", "Delivery");
  const copied = addExportPreset(renamed, video(), "Delivery (2)", "b");
  assert.deepEqual(copied.presets[0].parameters, copied.presets[1].parameters);
  assert.equal(
    availablePresetName(copied, "video", "Delivery"),
    "Delivery (3)",
  );
  assert.throws(
    () => addExportPreset(copied, video(), "ｄｅｌｉｖｅｒｙ", "c"),
    code("epNameExists"),
  );
  for (const name of [" ", "\n", "a\u0000b", "x".repeat(81)])
    assert.throws(
      () => renameExportPreset(copied, "a", name),
      code("epNameInvalid"),
    );
  assert.equal(deleteExportPreset(copied, "a").presets[0].id, "b");
  assert.equal(initial.presets[0].name, "Video");
});

test("import selection is explicit, creates copies, and is atomic when the total limit is exceeded", () => {
  const doc = addExportPreset(empty(), video(), "Video", "a");
  let incoming = addExportPreset(empty(), video(), "Video", "foreign-video");
  incoming = addExportPreset(
    incoming,
    captureExportRecipe(createCaptureDraft()),
    "Frame",
    "foreign-frame",
  );
  for (const ids of [[], ["missing"], ["foreign-video", "foreign-video"]])
    assert.throws(
      () => importSelectedExportPresets(doc, incoming, ids),
      code("epMissing"),
    );
  const imported = importSelectedExportPresets(doc, incoming, [
    "foreign-video",
  ]);
  assert.equal(imported.presets.length, 2);
  assert.equal(imported.presets[1].name, "Video (2)");
  assert.notEqual(imported.presets[1].id, "foreign-video");
  let full = empty();
  for (let n = 0; n < 100; n++)
    full = addExportPreset(full, video(), `V${n}`, `id${n}`);
  const storage = memoryStorage(encodeExportPresets(full)),
    repository = createExportPresetRepository(storage);
  assert.throws(
    () =>
      repository.update(
        (latest) =>
          importSelectedExportPresets(latest, incoming, [
            "foreign-video",
            "foreign-frame",
          ]),
        full,
      ),
    code("epCount"),
  );
  assert.equal(storage.writes, 0);
  assert.deepEqual(repository.read(), full);
});

test("converter applies only output parameters and rejects size overflow, unknown probes and locks", () => {
  const draft = createConverterWorkspace();
  draft.drafts.video = [source.path];
  draft.settings.video = {
    maxEdge: 0,
    audioBitrate: 0,
    customDirectory: true,
    directory: "D:/outputs",
  };
  const next = applyConverterExportRecipe(draft, video(), [source]);
  assert.equal(next.settings.video.maxEdge, 1920);
  assert.equal(next.settings.video.directory, draft.settings.video.directory);
  assert.equal(next.settings.video.customDirectory, true);
  assert.equal(next.drafts, draft.drafts);
  assert.equal(next.settings.audio, draft.settings.audio);
  assert.equal(next.submission, "idle");
  assert.equal(draft.settings.video.maxEdge, 0);
  assert.throws(
    () =>
      applyConverterExportRecipe(
        draft,
        {
          kind: "video",
          parameters: { ...video().parameters, maxEdge: 3840 },
        } as ExportRecipe,
        [source],
      ),
    code("c123SizeBlocked"),
  );
  assert.throws(
    () => applyConverterExportRecipe(draft, video(), [], false, true),
    code("c123SizeBlocked"),
  );
  assert.throws(
    () =>
      applyConverterExportRecipe({ ...draft, submission: "unknown" }, video(), [
        source,
      ]),
    code("epLocked"),
  );
  assert.throws(
    () => applyConverterExportRecipe(draft, video(), [source], true),
    code("epLocked"),
  );
  assert.equal(
    applyConverterExportRecipe(createConverterWorkspace(), video(), []).settings
      .video.maxEdge,
    1920,
  );
});

test("compression preserves sources, folders, subtitles, trials and IDs; NVENC is capability checked", () => {
  const draft = createCompressionDraft();
  draft.paths = [source.path];
  draft.activePath = source.path;
  draft.settings.directory = "D:/outputs";
  draft.settings.customDirectory = true;
  draft.recentIds = [8];
  draft.trialId = 9;
  draft.trialSeconds = 20;
  draft.subtitles = {};
  const recipe = compressionExportRecipe({
    ...draft,
    settings: {
      ...draft.settings,
      encoder: "nvenc",
      codec: "hevc",
      cq: 19,
      maxEdge: 1280,
    },
  });
  const capabilities = {
    h264: { available: true },
    hevc: { available: false },
  };
  assert.throws(
    () => applyCompressionExportRecipe(draft, recipe, [source], capabilities),
    code("vpEncoderUnavailable"),
  );
  assert.throws(
    () => applyCompressionExportRecipe(draft, recipe, [source]),
    code("vpEncoderCheckFailed"),
  );
  assert.throws(
    () =>
      applyCompressionExportRecipe(
        draft,
        recipe,
        [source],
        capabilities,
        false,
        false,
        true,
      ),
    code("vpEncoderChecking"),
  );
  capabilities.hevc.available = true;
  const next = applyCompressionExportRecipe(
    draft,
    recipe,
    [source],
    capabilities,
  );
  assert.equal(next.settings.encoder, "nvenc");
  assert.equal(next.settings.cq, 19);
  for (const key of [
    "paths",
    "activePath",
    "subtitles",
    "recentIds",
    "trialId",
    "trialSeconds",
    "locked",
  ] as const)
    assert.equal(next[key], draft[key]);
  assert.equal(next.settings.directory, "D:/outputs");
  assert.equal(next.settings.customDirectory, true);
  assert.equal(draft.settings.encoder, "cpu");
  for (const locked of [true, false])
    assert.throws(
      () =>
        applyCompressionExportRecipe(
          { ...draft, locked },
          recipe,
          [source],
          capabilities,
          !locked,
        ),
      code("epLocked"),
    );
});

test("target size presets enforce CPU/AAC and source budgets, including all batch sources", () => {
  const draft = createCompressionDraft();
  draft.paths = [source.path];
  draft.activePath = source.path;
  const recipe = compressionExportRecipe({
    ...draft,
    settings: {
      ...draft.settings,
      rateMode: "size",
      targetMB: 1,
      maxEdge: 1280,
    },
  });
  assert.equal(
    applyCompressionExportRecipe(draft, recipe, [source]).settings.rateMode,
    "size",
  );
  assert.throws(
    () =>
      applyCompressionExportRecipe(draft, recipe, [
        { ...source, video: { ...source.video, durationMs: 3600000 } },
      ]),
    code("vpTargetBudget"),
  );
  assert.throws(
    () =>
      applyCompressionExportRecipe(
        { ...draft, paths: [source.path, "small"] },
        recipe,
        [
          source,
          {
            ...source,
            path: "small",
            video: { ...source.video, width: 640, height: 360 },
          },
        ],
      ),
    code("c123SizeBlocked"),
  );
  assert.throws(
    () =>
      applyCompressionExportRecipe(
        draft,
        recipe,
        [source],
        undefined,
        false,
        true,
      ),
    code("c123SizeBlocked"),
  );
  assert.equal(
    applyCompressionExportRecipe(createCompressionDraft(), recipe, []).settings
      .maxEdge,
    1280,
  );
});

test("frame/GIF apply preserves source, range, name, directories, recent IDs and submission lock", () => {
  const draft = {
    ...createCaptureDraft(),
    mode: "gif" as const,
    path: source.path,
    start: "00:00:02.000",
    end: "00:00:05.000",
    name: "take 2",
    customDirectory: true,
    directory: "D:/outputs",
    recentIds: [10],
  };
  const recipe = captureExportRecipe({
    ...createCaptureDraft(),
    mode: "gif",
    maxEdge: 960,
    fps: 24,
    loop: false,
  });
  const next = applyCaptureExportRecipe(draft, recipe, [source]);
  assert.equal(next.maxEdge, 960);
  assert.equal(next.fps, 24);
  assert.equal(next.loop, false);
  for (const key of [
    "path",
    "start",
    "end",
    "name",
    "customDirectory",
    "directory",
    "recentIds",
    "locked",
  ] as const)
    assert.equal(next[key], draft[key]);
  assert.equal(
    applyCaptureExportRecipe(
      draft,
      captureExportRecipe({ ...createCaptureDraft(), format: "webp" }),
      [],
    ).format,
    "webp",
  );
  assert.throws(
    () =>
      applyCaptureExportRecipe(draft, recipe, [
        { ...source, video: { ...source.video, width: 640, height: 360 } },
      ]),
    code("c123SizeBlocked"),
  );
  assert.throws(
    () =>
      applyCaptureExportRecipe({ ...draft, locked: true }, recipe, [source]),
    code("epLocked"),
  );
  assert.throws(
    () => applyCaptureExportRecipe(draft, recipe, [source], true),
    code("epLocked"),
  );
  assert.equal(
    applyCaptureExportRecipe(createCaptureDraft(), recipe, []).maxEdge,
    960,
  );
});

test("storage publishes only after persistence; quota failures retain the previous collection", () => {
  const initial = addExportPreset(empty(), video(), "Video", "a");
  const storage = memoryStorage(encodeExportPresets(initial)),
    repository = createExportPresetRepository(storage);
  const seen: ExportPresetDocument[] = [];
  const unsubscribe = repository.subscribe(() => seen.push(repository.read()));
  storage.failWrite(true);
  assert.throws(
    () => repository.update((doc) => renameExportPreset(doc, "a", "New")),
    code("epWriteFailed"),
  );
  assert.deepEqual(repository.read(), initial);
  assert.equal(storage.writes, 0);
  assert.equal(seen.length, 0);
  storage.failWrite(false);
  const committed = repository.update((doc) =>
    renameExportPreset(doc, "a", "New"),
  );
  assert.deepEqual(seen, [committed]);
  assert.equal(storage.writes, 1);
  unsubscribe();
  repository.update((doc) => deleteExportPreset(doc, "a"));
  assert.equal(seen.length, 1);
});

test("corrupt, empty, inaccessible or disappeared storage never becomes a writable empty default", () => {
  const initial = addExportPreset(empty(), video(), "Video", "a");
  for (const bad of [
    "{",
    "",
    "null",
    "{}",
    JSON.stringify({ ...initial, version: 99 }),
  ]) {
    const storage = memoryStorage(bad),
      repository = createExportPresetRepository(storage);
    assert.throws(() => repository.read(), ExportPresetError);
    assert.throws(() => repository.update(() => empty()), ExportPresetError);
    assert.equal(storage.raw, bad);
    assert.equal(storage.writes, 0);
  }
  const storage = memoryStorage(encodeExportPresets(initial)),
    repository = createExportPresetRepository(storage);
  repository.read();
  storage.failRead(true);
  assert.throws(() => repository.update(() => empty()), code("epReadFailed"));
  storage.failRead(false);
  storage.replace(null);
  assert.throws(() => repository.read(), code("epStorageMissing"));
  assert.throws(
    () => repository.update(() => empty()),
    code("epStorageMissing"),
  );
  assert.equal(storage.writes, 0);
  storage.replace(encodeExportPresets(initial));
  assert.deepEqual(repository.read(), initial);
});

test("stale cross-tab confirmations and changes during a transaction cannot overwrite newer data", () => {
  const initial = addExportPreset(empty(), video(), "Video", "a");
  const storage = memoryStorage(encodeExportPresets(initial));
  const tabA = createExportPresetRepository(storage),
    tabB = createExportPresetRepository(storage);
  const stale = tabA.read();
  const newer = tabB.update(
    (doc) => renameExportPreset(doc, "a", "From B"),
    initial,
  );
  assert.throws(
    () => tabA.update((doc) => deleteExportPreset(doc, "a"), stale),
    code("epStorageChanged"),
  );
  assert.throws(() => tabA.check(stale), code("epStorageChanged"));
  assert.deepEqual(tabA.read(), newer);
  const newest = renameExportPreset(newer, "a", "Latest");
  assert.throws(
    () =>
      tabA.update((doc) => {
        storage.replace(encodeExportPresets(newest));
        return deleteExportPreset(doc, "a");
      }, newer),
    code("epStorageChanged"),
  );
  assert.deepEqual(tabB.read(), newest);
  assert.equal(storage.writes, 1);
});

test("File.text late success/failure is ignored after unmount, kind change or selecting another file", async () => {
  const text = encodeExportPresets(
    addExportPreset(empty(), video(), "Video", "a"),
  );
  await Promise.all(
    ["unmount", "kind-change", "new-file"].map(async (reason) => {
      let active = true,
        resolve!: (value: string) => void;
      const pending = readExportPresetFile(
        {
          size: 100,
          text: () =>
            new Promise<string>((done) => {
              resolve = done;
            }),
        },
        () => active,
      );
      active = false;
      resolve(text);
      assert.equal(await pending, undefined, reason);
    }),
  );
  let active = true,
    reject!: (error: Error) => void;
  const pending = readExportPresetFile(
    {
      size: 100,
      text: () =>
        new Promise<string>((_, fail) => {
          reject = fail;
        }),
    },
    () => active,
  );
  active = false;
  reject(Error("late disk error"));
  assert.equal(await pending, undefined);
  assert.equal(
    (
      await readExportPresetFile(
        { size: 100, text: async () => text },
        () => true,
      )
    )?.presets.length,
    1,
  );
  await assert.rejects(
    readExportPresetFile(
      {
        size: MAX_PRESET_BYTES + 1,
        text: async () => {
          throw Error("must not read");
        },
      },
      () => true,
    ),
    code("epTooLarge"),
  );
  await assert.rejects(
    readExportPresetFile({ size: 1, text: async () => "{" }, () => true),
    code("epInvalid"),
  );
});

test("all five locales cover the same messages and preserve interpolation variables", () => {
  const keys = Object.keys(exportPresetMessages.zh).sort();
  assert.equal(Object.keys(exportPresetMessages).length, 5);
  for (const locale of Object.values(exportPresetMessages)) {
    assert.deepEqual(Object.keys(locale).sort(), keys);
    assert.ok(Object.values(locale).every(Boolean));
    for (const key of keys)
      assert.deepEqual(
        locale[key].match(/\{\{\w+\}\}/g),
        exportPresetMessages.zh[key].match(/\{\{\w+\}\}/g),
      );
  }
});
