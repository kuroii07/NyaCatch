import fixtures from "../../../../core/internal/db/repo/testdata/task-center.json";
import type { Conversion } from "@mediago/shared-common";
import { isDownloadList } from "../../api/task-cache";
import test from "node:test";
import assert from "node:assert/strict";
import {
  conversionKind,
  centerPollInterval,
  canAct,
  taskKey,
  selectKeys,
  localFailureKind,
  recoveryTarget,
  conversionInputs,
} from "./model";
import { taskCenterMessages } from "../../i18n/task-center";

test("task identities and operations stay isolated across tables and unknown states", () => {
  assert.notEqual(
    taskKey({ source: "download", id: 1 }),
    taskKey({ source: "conversion", id: 1 }),
  );
  for (const source of ["download", "conversion"] as const)
    for (const action of ["start", "stop", "remove"] as const)
      assert.equal(canAct({ source, status: "future" }, action), false);
  assert.equal(
    canAct({ source: "download", status: "pending" }, "remove"),
    false,
  );
  assert.equal(
    canAct({ source: "download", status: "pending" }, "start"),
    false,
  );
  assert.equal(canAct({ source: "download", status: "pending" }, "stop"), true);
  assert.equal(
    canAct({ source: "conversion", status: "converting" }, "remove"),
    false,
  );
  assert.equal(
    canAct({ source: "conversion", status: "done" }, "start"),
    false,
  );
  assert.equal(
    canAct({ source: "conversion", status: "failed" }, "start"),
    true,
  );
});
test("Windows selection supports Ctrl, Shift, checkbox and stale anchors", () => {
  const keys = ["download:1", "conversion:1", "conversion:2", "download:2"];
  assert.deepEqual(
    selectKeys(keys, [keys[0]], keys[1], keys[0], { ctrl: true }),
    keys.slice(0, 2),
  );
  assert.deepEqual(
    selectKeys(keys, keys.slice(0, 2), keys[0], keys[1], { toggle: true }),
    [keys[1]],
  );
  assert.deepEqual(
    selectKeys(keys, [keys[3]], keys[2], keys[0], { shift: true }),
    keys.slice(0, 3),
  );
  assert.deepEqual(
    selectKeys(keys, [keys[3]], keys[1], keys[0], { shift: true, ctrl: true }),
    [keys[3], keys[0], keys[1]],
  );
  assert.deepEqual(
    selectKeys(keys, [keys[0]], keys[2], "deleted", { shift: true }),
    [keys[2]],
  );
  assert.deepEqual(selectKeys(keys, [keys[0]], "old", keys[0], {}), [keys[0]]);
});
test("local errors use specific conservative causes without guessing unknown failures", () => {
  for (const [detail, kind] of [
    ["No space left on device", "space"],
    ["There is not enough space on the disk.", "space"],
    ["cannot create output: Access is denied.", "permission"],
    ["file is being used by another process", "busy"],
    ["Cannot load nvcuda.dll; h264_nvenc unavailable", "gpu"],
    [
      "input file unavailable: The system cannot find the file specified.",
      "missing",
    ],
    ["Could not find tag for codec opus in container", "codec"],
    ["conversion interrupted; retry", "interrupted"],
    ["ffmpeg failed: exit status 1", "unknown"],
    ["", "unknown"],
  ])
    assert.equal(localFailureKind(detail), kind, detail);
});
test("recovery uses all merge sources and the appropriate frame/GIF destination", () => {
  const options = {
    version: 1 as const,
    merge: { paths: ["a.mp4", "b.mp4"], name: "merged" },
  };
  assert.deepEqual(conversionInputs({ path: "a.mp4", options }), [
    "a.mp4",
    "b.mp4",
  ]);
  assert.equal(
    recoveryTarget({
      outputFormat: "GIF",
      options: { version: 1, capture: { startMs: 0, endMs: 1000 } },
    }),
    "gif",
  );
  assert.equal(
    recoveryTarget({
      outputFormat: "png",
      options: { version: 1, capture: { startMs: 0 } },
    }),
    "frame",
  );
});
test("all task and recovery copy exists in all five UI languages", () => {
  const baseline = Object.keys(taskCenterMessages.zh).sort();
  for (const translations of Object.values(taskCenterMessages)) {
    assert.deepEqual(Object.keys(translations).sort(), baseline);
    for (const value of Object.values(translations)) assert.ok(value.trim());
  }
});

test("page description and subtitle-file label remain distinct localized concepts", () => {
  for (const dict of Object.values(taskCenterMessages)) {
    assert.notEqual(dict.tcSubtitle, dict.tcSubtitleFile);
    assert.ok(dict.tcSearchAction.length > 0);
  }
});

test("center backs off while idle but follows processing and queued downloads", () => {
  assert.equal(centerPollInterval({ list: [] }), 30000);
  assert.equal(
    centerPollInterval({
      list: [{ source: "conversion", state: "waiting", status: "pending" }],
    }),
    30000,
  );
  assert.equal(
    centerPollInterval({
      list: [{ source: "download", state: "waiting", status: "pending" }],
    }),
    3000,
  );
  assert.equal(
    centerPollInterval({
      list: [{ source: "conversion", state: "running", status: "converting" }],
    }),
    1500,
  );
  assert.equal(
    centerPollInterval({
      list: [{ source: "download", state: "running", status: "downloading" }],
    }),
    3000,
  );
});
test("download list invalidation includes both existing pages without refreshing the center twice", () => {
  assert.ok(isDownloadList(["media-tasks", "done"]));
  assert.ok(isDownloadList(["workbench-recent", "local"]));
  assert.equal(isDownloadList(["task-center"]), false);
  assert.equal(isDownloadList(null), false);
});

test("Go task center examples agree with local recovery and operation permissions", () => {
  for (const item of fixtures) {
    const source = item.source === "download" ? "download" : "conversion";
    if (source === "conversion") {
      const row = {
        outputFormat: item.format ?? "",
        options: item.options as Conversion["options"],
        path: item.path ?? "",
      };
      assert.equal(conversionKind(row), item.kind);
      assert.equal(conversionInputs(row)[0], item.path);
    }
    const actions = (["start", "stop", "remove"] as const).filter((action) =>
      canAct({ source, status: item.status }, action),
    );
    assert.deepEqual(actions, item.actions, item.status);
  }
});
