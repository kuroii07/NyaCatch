import { useCallback, useEffect, useRef, useState } from "react";
import {
  capturedContextKey,
  type CapturedSourceContext,
} from "@mediago/shared-common";
import { usePlatform } from "@/hooks/use-platform";
import type { SourceData } from "@/store/browser";

export function useSourceContexts(sources: SourceData[]) {
  const { browser } = usePlatform();
  const [contexts, setContexts] = useState<
    Record<string, CapturedSourceContext>
  >({});
  const [reading, setReading] = useState(false);
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(false);
  const currentSources = useRef(sources);
  currentSources.current = sources;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      revision.current++;
    };
  }, []);
  const refresh = useCallback(async () => {
    if (pending.current || !mounted.current) return;
    const ticket = revision.current;
    pending.current = true;
    setReading(true);
    try {
      const result = await browser.sourceContexts();
      if (ticket !== revision.current) return;
      const allowed = new Set(
        currentSources.current.map(capturedContextKey).filter(Boolean),
      );
      setContexts((before) => {
        const next = Object.fromEntries(
          Object.entries(before).filter(([key]) => allowed.has(key)),
        );
        for (const item of result) {
          const key = JSON.stringify([item.documentURL, item.mediaKey]);
          if (allowed.has(key)) next[key] = item;
        }
        return next;
      });
      setFailed(false);
    } catch {
      if (ticket === revision.current) setFailed(true);
    } finally {
      pending.current = false;
      if (mounted.current) setReading(false);
    }
  }, [browser]);
  useEffect(() => {
    revision.current++;
    // Captures can arrive as a synchronous IPC burst. Updating React state for
    // every source here creates nested external-store/passive-effect updates.
    // Busy state belongs to the actual read above, not to each captured request.
    if (!sources.length) {
      setContexts((before) => (Object.keys(before).length ? {} : before));
      setFailed(false);
      return;
    }
    const first = setTimeout(() => void refresh(), 200);
    // A poster/card can appear just after the media request. Retry once without
    // polling the site indefinitely or playing/loading media to identify it.
    const late = setTimeout(() => void refresh(), 1400);
    return () => {
      revision.current++;
      clearTimeout(first);
      clearTimeout(late);
    };
  }, [sources, refresh]);
  return { contexts, refresh, reading, failed };
}
