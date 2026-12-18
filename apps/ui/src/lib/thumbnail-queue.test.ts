import test from "node:test";
import assert from "node:assert/strict";
import { createThumbnailQueue } from "./thumbnail-queue";

test("only two requests run and an error releases the next slot", async () => {
  const queue = createThumbnailQueue();
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const starts: string[] = [];
  let active = 0,
    peak = 0;
  const tasks = ["a", "b", "c", "d"].map((key) => {
    queue.watch(key);
    return queue.load(key, async () => {
      starts.push(key);
      peak = Math.max(++active, peak);
      await gate;
      active--;
      if (key === "a") throw Error("cover unavailable");
      return key;
    });
  });
  assert.deepEqual(starts, ["a", "b"]);
  resume();
  const results = await Promise.allSettled(tasks);
  assert.equal(peak, 2);
  assert.deepEqual(starts, ["a", "b", "c", "d"]);
  assert.deepEqual(
    results.map((r) => r.status),
    ["rejected", "fulfilled", "fulfilled", "fulfilled"],
  );
});
test("a queued thumbnail skips detached rows but keeps a shared consumer", async () => {
  const queue = createThumbnailQueue();
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const release = queue.watch("a");
  const releaseB = queue.watch("b");
  const first = queue.load("a", () => gate);
  const second = queue.load("b", () => gate);
  const detach = queue.watch("old");
  const stale = queue.load("old", async () =>
    assert.fail("missing row fetched"),
  );
  const leaveHome = queue.watch("shared");
  const leaveList = queue.watch("shared");
  const shared = queue.load("shared", async () => "ok");
  detach();
  leaveHome();
  resume();
  await assert.rejects(stale, { name: "AbortError" });
  assert.equal(await shared, "ok");
  await Promise.all([first, second]);
  release();
  releaseB();
  leaveList();
});
