import test from "node:test";
import assert from "node:assert/strict";
import {
  submitInOrder,
  requireCreatedConversion,
  readBatchProgress,
} from "./conversion-batch";

test("a delayed acknowledgement blocks later writes and a failed checkpoint stops submission", async () => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const seen: number[] = [];
  const batch = submitInOrder([1, 2, 3], async (id) => {
    seen.push(id);
    if (id === 1) await gate;
    return id !== 2;
  });
  await Promise.resolve();
  assert.deepEqual(seen, [1]);
  resume();
  assert.equal(await batch, false);
  assert.deepEqual(seen, [1, 2]);
});

test("unknown creation cannot advance and exceptions propagate", async () => {
  for (const id of [0, -1, NaN, 1.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => requireCreatedConversion({ id }));
  const confirmed: number[] = [];
  await assert.rejects(
    submitInOrder([1, 0, 3], async (id) => {
      confirmed.push(requireCreatedConversion({ id }).id);
      return true;
    }),
    /acknowledgement/,
  );
  assert.deepEqual(confirmed, [1]);
  assert.equal(await submitInOrder([], async () => false), true);
  assert.equal(await submitInOrder([1, 2], async () => true), true);
});

test("progress readers preserve order, isolate failed rows and cap concurrency", async () => {
  let peak = 0,
    active = 0;
  const ids = Array.from({ length: 20 }, (_, i) => i);
  const rows = await readBatchProgress(ids, async (id) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, id === 0 ? 12 : 1));
    active--;
    if (id === 3) throw Error("missing");
    return id;
  });
  assert.equal(peak, 4);
  assert.deepEqual(
    rows,
    ids.map((id) => (id === 3 ? null : id)),
  );
  assert.deepEqual(await readBatchProgress([], async (id) => id), []);
});
