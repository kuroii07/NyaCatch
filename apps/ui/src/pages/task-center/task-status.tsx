import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { CenterTask } from "@/api/task-center";
import { BrandCheck } from "@/components/brand-marks";
import { NcProgress } from "@/components/nc-progress";
import { useDownloadProgress } from "@/hooks/use-download-progress";
import { useTaskStatusMotion } from "@/hooks/use-task-status-motion";
import { taskKey } from "./model";

export function TaskState({ task }: { task: CenterTask }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLSpanElement>(null);
  useTaskStatusMotion(ref, task.state, taskKey(task), false);
  return (
    <span ref={ref} className={"tc-state is-" + task.state}>
      {task.state === "done" && (
        <BrandCheck
          width={12}
          height={12}
          data-nc-completion="true"
          aria-hidden
        />
      )}
      {t("tcState_" + task.state)}
    </span>
  );
}
function Meter({
  task,
  value,
  speed,
}: {
  task: CenterTask;
  value?: number;
  speed?: string;
}) {
  return (
    <div className="tc-meter">
      <NcProgress
        value={value}
        label={task.name || "#" + task.id}
        state={task.state === "stopped" ? "paused" : "active"}
      />
      {value !== undefined && <small>{Number(value.toFixed(1))}%</small>}
      {speed && <small>{speed}</small>}
    </div>
  );
}
function DownloadMeter({ task }: { task: CenterTask }) {
  const { percent, speed } = useDownloadProgress(task.id, task.status);
  const value = percent > 0 && percent < 100 ? percent : undefined;
  if (task.state === "stopped" && value === undefined) return null;
  return <Meter task={task} value={value} speed={speed} />;
}
export function TaskProgress({ task }: { task: CenterTask }) {
  if (task.state !== "running" && task.state !== "stopped") return null;
  if (task.source === "download") return <DownloadMeter task={task} />;
  if (task.state === "stopped" && !task.progress) return null;
  return <Meter task={task} value={task.progress} />;
}
