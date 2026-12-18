// A create response can be lost after the core has committed it. Never issue
// the next write until the caller confirms this item is safe to advance.
export async function submitInOrder<T>(
  items: readonly T[],
  submit: (item: T) => Promise<boolean>,
): Promise<boolean> {
  async function next(index: number): Promise<boolean> {
    if (index === items.length) return true;
    if (!(await submit(items[index]))) return false;
    return next(index + 1);
  }
  return next(0);
}

export function requireCreatedConversion<T extends { id: number }>(row: T): T {
  if (!Number.isSafeInteger(row?.id) || row.id <= 0)
    throw new Error("Invalid conversion acknowledgement");
  return row;
}

export async function readBatchProgress<T>(
  ids: readonly number[],
  read: (id: number) => Promise<T>,
) {
  const rows: (T | null)[] = Array(ids.length).fill(null);
  let cursor = 0;
  async function worker(): Promise<void> {
    if (cursor >= ids.length) return;
    const index = cursor++;
    rows[index] = await read(ids[index]).catch(() => null);
    return worker();
  }
  await Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));
  return rows;
}
