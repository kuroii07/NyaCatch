import assert from "node:assert/strict";
import test from "node:test";
import type { LocalFileCheck } from "@mediago/shared-common";
import { createConverterWorkspace } from "../pages/converter-page/converter-workspace";
import { createCaptureDraft } from "../pages/capture-page/capture-model";
import { createCompressionDraft } from "../pages/compress-page/compress-model";
import { defaultSubtitleStyle } from "../pages/compress-page/subtitle-model";
import { createMergeDraft } from "../pages/merge-page/merge-model";
import { createMuxDraft } from "../pages/mux-page/mux-model";
import { createTrimWorkspace } from "../pages/trim-page/trim-model";
import { mediaHandoffMessages } from "../i18n/media-handoff";
import {
  checkHandoffFiles,
  createHandoffGate,
  handoffFileIssue,
  prepareHandoff,
  transactHandoff,
  type HandoffChoice,
  type HandoffOptions,
  type HandoffPort,
} from "./media-handoff";

const video = (path: string, durationMs = 60000): LocalFileCheck => ({
  path,
  available: true,
  video: { width: 1920, height: 1080 },
  audio: { codec: "aac", sampleRate: 48000, channels: 2, extension: "m4a" },
  media: { durationMs, hasVideo: true, hasAudio: true },
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function transactionHarness(occupied = false) {
  let value = createConverterWorkspace(),
    blocked = false,
    alive = true,
    persisted = true;
  if (occupied) value.drafts.video = ["old"];
  let saves = 0,
    choices = 0;
  const checked: string[][] = [];
  const port: HandoffPort<typeof value> = {
    read: () => ({ value, blocked }),
    save: (update) => {
      const next = update(value);
      saves++;
      if (!persisted) return false;
      value = next;
      return true;
    },
  };
  const args = {
    target: "video" as const,
    paths: ["new"],
    port,
    alive: () => alive,
    choose: async (): Promise<HandoffChoice> => {
      choices++;
      return "append";
    },
    check: async (paths: string[]) => {
      checked.push(paths);
      return paths.map((path) => video(path));
    },
  };
  return {
    args,
    get value() {
      return value;
    },
    get saves() {
      return saves;
    },
    get choices() {
      return choices;
    },
    checked,
    edit: () => {
      value = { ...value };
    },
    lock: () => {
      blocked = true;
    },
    unmount: () => {
      alive = false;
    },
    failSave: () => {
      persisted = false;
    },
  };
}

test("handoff preserves converter settings and other mode drafts; case/slash deduplication keeps order", () => {
  const draft = createConverterWorkspace();
  draft.drafts.video = ["C:/old.mp4"];
  draft.drafts.image = ["image"];
  draft.settings.video = {
    ...draft.settings.video,
    maxEdge: 1280,
    directory: "output",
    customDirectory: true,
  };
  const plan = prepareHandoff(
    "video",
    draft,
    ["c:\\OLD.mp4", "new", "NEW"],
    "append",
  );
  assert.deepEqual(plan.paths, ["C:/old.mp4", "new"]);
  const result = plan.build(plan.checks.map((path) => video(path)));
  assert.deepEqual(result.drafts.video, ["C:/old.mp4", "new"]);
  assert.equal(result.settings, draft.settings);
  assert.equal(result.formats, draft.formats);
  assert.equal(result.qualities, draft.qualities);
  assert.equal(result.drafts.image, draft.drafts.image);
  assert.deepEqual(draft.drafts.video, ["C:/old.mp4"]);
});

test("video and image reject maxEdge above any retained or incoming source without resetting settings", () => {
  for (const target of ["video", "image"] as const) {
    const draft = createConverterWorkspace();
    draft.settings[target].maxEdge = 1920;
    draft.drafts[target] = ["small-old"];
    const plan = prepareHandoff(target, draft, ["large-new"], "append");
    const small = { ...video("small-old"), video: { width: 640, height: 360 } };
    assert.throws(() => plan.build([small, video("large-new")]), /mhSize/);
    assert.equal(draft.settings[target].maxEdge, 1920);
    const replacement = prepareHandoff(target, draft, ["small-new"], "replace");
    assert.throws(
      () => replacement.build([{ ...small, path: "small-new" }]),
      /mhSize/,
    );
    draft.settings[target].maxEdge = 0;
    assert.doesNotThrow(() => plan.build([small, video("large-new")]));
  }
});

test("audio menu keeps configured format; legacy shortcut uses original only for empty audio draft", () => {
  const draft = createConverterWorkspace();
  draft.formats.audio = "mp3";
  assert.equal(
    prepareHandoff("audio", draft, ["new"], "append").build([video("new")])
      .formats.audio,
    "mp3",
  );
  const options: HandoffOptions = { audioShortcut: true };
  assert.equal(
    prepareHandoff("audio", draft, ["new"], "append", options).build([
      video("new"),
    ]).formats.audio,
    "original",
  );
  const unsupported = video("new");
  assert.ok(unsupported.audio);
  unsupported.audio.extension = undefined;
  assert.throws(
    () =>
      prepareHandoff("audio", draft, ["new"], "append", options).build([
        unsupported,
      ]),
    /mhInvalid/,
  );
  assert.doesNotThrow(() =>
    prepareHandoff("audio", draft, ["new"], "append").build([unsupported]),
  );
  draft.drafts.audio = ["old"];
  assert.equal(
    prepareHandoff("audio", draft, ["new"], "append", options).build([
      video("new"),
      video("old"),
    ]).formats.audio,
    "mp3",
  );
});

test("all retained files must be present, available and compatible, independent of response order", () => {
  const draft = createConverterWorkspace();
  draft.drafts.audio = ["old"];
  const plan = prepareHandoff("audio", draft, ["new"], "append");
  assert.throws(() => plan.build([video("new")]), /mhInvalid/);
  assert.throws(
    () => plan.build([video("new"), { ...video("old"), available: false }]),
    /mhInvalid/,
  );
  assert.throws(
    () =>
      plan.build([
        video("new"),
        {
          ...video("old"),
          media: { durationMs: 30, hasVideo: true, hasAudio: false },
        },
      ]),
    /mhInvalid/,
  );
  assert.deepEqual(plan.build([video("new"), video("old")]).drafts.audio, [
    "old",
    "new",
  ]);
});

test("single source targets reject batches before deduplication; no first-item selection", () => {
  for (const target of ["trim", "frame", "gif"] as const) {
    const draft =
      target === "trim" ? createTrimWorkspace() : createCaptureDraft();
    assert.throws(
      () => prepareHandoff(target, draft, ["same", "same"], "replace"),
      /mhSingle/,
    );
  }
});

test("GIF keeps valid range and options, corrects invalid ranges, and never exceeds 30 seconds", () => {
  const draft = {
    ...createCaptureDraft(),
    start: "00:00:12.000",
    end: "00:00:40.000",
    name: "kept",
    fps: 24,
    directory: "output",
    customDirectory: true,
  };
  const next = prepareHandoff("gif", draft, ["new"], "replace").build([
    video("new"),
  ]);
  assert.equal(next.mode, "gif");
  assert.equal(next.start, draft.start);
  assert.equal(next.end, draft.end);
  assert.equal(next.fps, 24);
  assert.equal(next.directory, "output");
  assert.equal(next.name, "kept");
  const short = prepareHandoff("gif", draft, ["short"], "replace").build([
    video("short", 2000),
  ]);
  assert.equal(short.start, "00:00:00.000");
  assert.equal(short.end, "00:00:02.000");
  const long = prepareHandoff(
    "gif",
    { ...draft, start: "0", end: "50" },
    ["new"],
    "replace",
  ).build([video("new")]);
  assert.equal(long.end, "00:00:03.000");
});

test("trim replacement resets source ranges but preserves output settings; same source retains clips", () => {
  const draft = {
    ...createTrimWorkspace(),
    path: "OLD",
    format: "mkv",
    directory: "output",
    customDirectory: true,
    start: "1",
    end: "2",
  };
  const next = prepareHandoff("trim", draft, ["new"], "replace").build([
    video("new"),
  ]);
  assert.equal(next.format, "mkv");
  assert.equal(next.directory, "output");
  assert.equal(next.start, "00:00:00.000");
  assert.equal(
    prepareHandoff("trim", draft, ["old"], "replace").build([video("old")])
      .segments,
    draft.segments,
  );
});

test("merge preserves intentional duplicate clips and IDs while deduplicating handoff additions", () => {
  const draft = {
    ...createMergeDraft(),
    name: "kept",
    items: [
      { id: "a", path: "old" },
      { id: "b", path: "old" },
    ],
    activeId: "b",
  };
  const plan = prepareHandoff("merge", draft, ["OLD", "new", "NEW"], "append");
  assert.deepEqual(plan.checks, ["old", "new"]);
  const next = plan.build([video("old"), video("new")]);
  assert.deepEqual(next.items.slice(0, 2), draft.items);
  assert.equal(next.items.length, 3);
  assert.equal(next.activeId, "b");
  assert.equal(next.name, "kept");
  const audio = {
    ...video("new"),
    video: undefined,
    media: { durationMs: 1000, hasVideo: false, hasAudio: true },
  };
  assert.throws(() => plan.build([video("old"), audio]), /mhInvalid/);
});

test("capacity is atomic, deduplicated before counting, with explicit replacement", () => {
  const draft = createConverterWorkspace();
  draft.drafts.video = Array.from({ length: 20 }, (_, i) => `old-${i}`);
  assert.throws(
    () => prepareHandoff("video", draft, ["new"], "append"),
    /mhLimit/,
  );
  assert.throws(
    () => prepareHandoff("video", draft, ["old-1"], "append"),
    /mhDuplicate/,
  );
  assert.deepEqual(
    prepareHandoff("video", draft, ["new", "NEW"], "replace").paths,
    ["new"],
  );
});

test("compression checks retained files and subtitle availability; mux combine is not silently reset", () => {
  const draft = createCompressionDraft();
  draft.paths = ["old"];
  draft.activePath = "old";
  draft.subtitles = {
    old: {
      path: "sub.srt",
      enabled: true,
      format: "srt",
      sourceHash: "a".repeat(64),
      offsetMs: 0,
      style: defaultSubtitleStyle(),
    },
  };
  const plan = prepareHandoff("compress", draft, ["new"], "append");
  assert.deepEqual(plan.checks, ["old", "new", "sub.srt"]);
  assert.throws(() => plan.build([video("old"), video("new")]), /mhInvalid/);
  const next = plan.build([
    video("old"),
    video("new"),
    { path: "sub.srt", available: true },
  ]);
  assert.equal(next.settings, draft.settings);
  assert.equal(next.subtitles?.old, draft.subtitles.old);
  assert.throws(
    () =>
      plan.build([
        { ...video("old"), video: { width: 1920, height: 1080, hdr: true } },
        video("new"),
        { path: "sub.srt", available: true },
      ]),
    /mhInvalid/,
  );
  assert.throws(
    () =>
      prepareHandoff(
        "mux",
        { ...createMuxDraft(), mode: "combine" },
        ["new"],
        "append",
      ),
    /mhMuxMode/,
  );
});

test("capability checks reject unknown media and absent tracks rather than trusting extension", () => {
  for (const target of [
    "video",
    "audio",
    "image",
    "trim",
    "merge",
    "compress",
    "frame",
    "gif",
    "mux",
  ] as const)
    assert.equal(
      handoffFileIssue(target, { path: "looks-like.mp4", available: true }),
      "mhInvalid",
    );
  const image = {
    path: "image",
    available: true,
    video: { width: 100, height: 200 },
    media: { durationMs: 0, hasVideo: true, hasAudio: false },
  };
  assert.equal(handoffFileIssue("image", image), undefined);
  assert.equal(handoffFileIssue("gif", image), "mhInvalid");
});

test("transaction confirms occupied destination, checks before saving, and writes only once", async () => {
  const h = transactionHarness(true);
  assert.equal(await transactHandoff(h.args), true);
  assert.equal(h.choices, 1);
  assert.equal(h.saves, 1);
  assert.deepEqual(h.checked, [["old", "new"]]);
  assert.deepEqual(h.value.drafts.video, ["old", "new"]);
});

test("cancelled confirmation and locked target perform no checks or writes", async () => {
  const cancelled = transactionHarness(true);
  assert.equal(
    await transactHandoff({ ...cancelled.args, choose: async () => "cancel" }),
    false,
  );
  assert.equal(cancelled.saves, 0);
  assert.deepEqual(cancelled.checked, []);
  const locked = transactionHarness();
  locked.lock();
  await assert.rejects(transactHandoff(locked.args), /mhLocked/);
  assert.equal(locked.saves, 0);
  assert.deepEqual(locked.checked, []);
});

test("edits, submission locks, or unmount during confirmation invalidate the transaction", async () => {
  await Promise.all(
    (["edit", "lock", "unmount"] as const).map(async (change) => {
      const h = transactionHarness(true),
        pending = deferred<HandoffChoice>();
      const sending = transactHandoff({
        ...h.args,
        choose: () => pending.promise,
      });
      h[change]();
      pending.resolve("append");
      await assert.rejects(sending, /mhChanged|mhLocked|mhCancelled/);
      assert.equal(h.saves, 0);
      assert.deepEqual(h.checked, []);
    }),
  );
});

test("late file checks cannot save after edits, submission locks or route disposal", async () => {
  await Promise.all(
    (["edit", "lock", "unmount"] as const).map(async (change) => {
      const h = transactionHarness(),
        pending = deferred<LocalFileCheck[]>();
      const sending = transactHandoff({
        ...h.args,
        check: () => pending.promise,
      });
      h[change]();
      pending.resolve([video("new")]);
      await assert.rejects(sending, /mhChanged|mhLocked|mhCancelled/);
      assert.equal(h.saves, 0);
    }),
  );
});

test("failed or incomplete checks and failed persistence never report success", async () => {
  const incomplete = transactionHarness();
  await assert.rejects(
    transactHandoff({ ...incomplete.args, check: async () => [] }),
    /mhInvalid/,
  );
  assert.equal(incomplete.saves, 0);
  const thrown = transactionHarness();
  await assert.rejects(
    transactHandoff({
      ...thrown.args,
      check: async () => {
        throw Error("IPC failure");
      },
    }),
    /IPC failure/,
  );
  assert.equal(thrown.saves, 0);
  const failed = transactionHarness();
  const before = failed.value;
  failed.failSave();
  await assert.rejects(transactHandoff(failed.args), /mhStorage/);
  assert.equal(failed.value, before);
});

test("checks are chunked to the shell's 20-item limit, including retained subtitles", async () => {
  let draft = createCompressionDraft();
  draft.paths = Array.from({ length: 19 }, (_, i) => `old-${i}`);
  draft.activePath = draft.paths[0];
  draft.subtitles = Object.fromEntries(
    draft.paths.map((path, i) => [
      path,
      {
        path: `sub-${i}.srt`,
        enabled: true,
        format: "srt" as const,
        sourceHash: "a".repeat(64),
        offsetMs: 0,
        style: defaultSubtitleStyle(),
      },
    ]),
  );
  const batches: number[] = [];
  assert.equal(
    await transactHandoff({
      target: "compress",
      paths: ["new"],
      alive: () => true,
      port: {
        read: () => ({ value: draft, blocked: false }),
        save: (update) => {
          draft = update(draft);
          return true;
        },
      },
      choose: async () => "append",
      check: async (paths) => {
        batches.push(paths.length);
        return paths.map((path) =>
          path.endsWith(".srt") ? { path, available: true } : video(path),
        );
      },
    }),
    true,
  );
  assert.deepEqual(batches, [20, 19]);
  assert.equal(draft.paths.length, 20);
});

test("shared gate rejects duplicate clicks and ignores obsolete releases", () => {
  const gate = createHandoffGate();
  let changes = 0;
  const unsubscribe = gate.subscribe(() => changes++);
  const first = gate.acquire();
  assert.ok(first);
  assert.equal(gate.busy(), true);
  assert.equal(gate.acquire(), undefined);
  gate.release(first);
  const next = gate.acquire();
  assert.ok(next);
  gate.release(first);
  assert.equal(gate.busy(), true);
  gate.release(next);
  assert.equal(gate.busy(), false);
  assert.equal(changes, 4);
  unsubscribe();
});

test("a disposal between inspection batches prevents further shell reads", async () => {
  let active = true,
    reads = 0;
  await assert.rejects(
    checkHandoffFiles(
      Array.from({ length: 40 }, (_, i) => `file-${i}`),
      async (paths) => {
        reads++;
        active = false;
        return paths.map((path) => video(path));
      },
      () => {
        if (!active) throw Error("disposed");
      },
    ),
    /disposed/,
  );
  assert.equal(reads, 1);
});

test("changes immediately inside the synchronous save callback cannot overwrite a newer draft", async () => {
  const h = transactionHarness();
  await assert.rejects(
    transactHandoff({
      ...h.args,
      port: {
        read: h.args.port.read,
        save: (update) => {
          h.edit();
          update(h.value);
          return true;
        },
      },
    }),
    /mhChanged/,
  );
  assert.equal(h.saves, 0);
});

test("all five locales expose identical complete handoff keys", () => {
  const keys = Object.keys(mediaHandoffMessages.zh).sort();
  for (const messages of Object.values(mediaHandoffMessages)) {
    assert.deepEqual(Object.keys(messages).sort(), keys);
    assert.ok(Object.values(messages).every((value) => value.trim()));
  }
});
