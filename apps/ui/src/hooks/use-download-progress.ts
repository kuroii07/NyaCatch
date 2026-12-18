import { useRef, useEffect } from "react";
import { useDownloadStore } from "@/store/download";

export function useDownloadProgress(id: number, status: string) {
  const live = useDownloadStore((state) => state.eventsMap.get(String(id)));
  const lastProgress = useRef<{ id: number; status: string; value?: number }>({
    id,
    status,
  });
  const parsedMeasurement = live ? Number(live.percent) : undefined;
  const measurement = Number.isFinite(parsedMeasurement)
    ? parsedMeasurement
    : undefined;
  useEffect(() => {
    // Active polling contains only active tasks. Another download can therefore
    // remove a stopped task's entry without invalidating its last measurement.
    const before = lastProgress.current;
    const newRun =
      ["pending", "downloading"].includes(status) &&
      !["pending", "downloading"].includes(before.status);
    const reset = before.id !== id || newRun || status === "ready";
    lastProgress.current = {
      id,
      status,
      value:
        status === "downloading" && measurement !== undefined
          ? measurement
          : reset
            ? undefined
            : before.value,
    };
  }, [measurement, status, id]);
  const measuredPercent =
    measurement ??
    (status === "stopped" && lastProgress.current.id === id
      ? lastProgress.current.value
      : undefined);
  const percent = Math.max(0, Math.min(100, measuredPercent || 0));

  return {
    percent,
    speed:
      status === "downloading"
        ? live?.speed?.replace(/^([\d.]+\s*[KMGT]?i?B)$/, "$1/s")
        : undefined,
  };
}
