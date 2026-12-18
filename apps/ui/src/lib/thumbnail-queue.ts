// The core decodes at most two covers at once. Sending more requests to
// the same HTTP/1.1 origin can block queue actions behind slow cover lookups.
export function createThumbnailQueue() {
  const users = new Map<string, number>();
  const waiting: Array<() => void> = [];
  let active = 0;

  function watch(key: string) {
    users.set(key, (users.get(key) ?? 0) + 1);
    return () => {
      const remaining = (users.get(key) ?? 1) - 1;
      if (remaining) users.set(key, remaining);
      else users.delete(key);
    };
  }

  async function load<T>(key: string, request: () => Promise<T>): Promise<T> {
    if (active < 2) active++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      // SWR can share an in-flight request between the home and queue pages.
      // Skip a queued cover only if all its consumers have gone away.
      if (!users.has(key))
        throw new DOMException("Thumbnail no longer visible", "AbortError");
      return await request();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  }

  return { watch, load };
}
