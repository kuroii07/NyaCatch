import { useEffect, useRef, useCallback } from "react";
import { onDownloadEvent } from "@/api/events";
import { useDownloadStore } from "@/store/download";

export function useMediaTaskEvents(refresh: () => unknown) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  useEffect(() => {
    const unsubscribe = onDownloadEvent((_, event) => {
      if (event.type === "progress") {
        useDownloadStore.getState().setEvents(event.data);
        return;
      }
      // Bound bursts without postponing refresh indefinitely on a busy queue.
      if (timer.current !== undefined) return;
      timer.current = setTimeout(() => {
        timer.current = undefined;
        void refresh();
      }, 120);
    });
    return () => {
      unsubscribe();
      cancel();
    };
  }, [refresh, cancel]);
  return cancel;
}
