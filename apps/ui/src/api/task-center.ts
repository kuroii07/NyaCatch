import { http } from "@/utils/http";
import type { Conversion, Video, MediaOptions } from "@mediago/shared-common";
export const centerKinds = [
  "download",
  "video",
  "audio",
  "image",
  "trim",
  "merge",
  "capture",
  "compress",
  "mux",
] as const;
export type CenterKind = (typeof centerKinds)[number];
export type CenterState =
  | "waiting"
  | "running"
  | "stopped"
  | "failed"
  | "done"
  | "unknown";
export interface CenterTask {
  id: number;
  source: "download" | "conversion";
  kind: CenterKind;
  name: string;
  status: string;
  state: CenterState;
  path: string;
  outputPath: string;
  outputFormat: string;
  createdDate: string;
  progress: number;
}
export interface CenterResult {
  list: CenterTask[];
  total: number;
}
export interface CenterQuery {
  current?: number;
  pageSize?: number;
  search?: string;
  kind?: string;
  state?: string;
  path?: string;
}
export const getCenterTasks = (
  params: CenterQuery,
  signal?: AbortSignal,
): Promise<CenterResult> => http.get("/api/task-center", { params, signal });
export const getCenterDetail = (
  task: CenterTask,
): Promise<
  | Conversion
  | (Video & {
      file?: string;
      exists: boolean;
      outputPath?: string;
      options?: MediaOptions;
    })
> => http.get(`/api/task-center/${task.source}/${task.id}`);
