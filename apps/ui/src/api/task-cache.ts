export const taskListKey = "media-tasks";
export const recentTasksKey = "workbench-recent";
export const centerListKey = "task-center";
export const centerDetailKey = "center-detail";
export const isDownloadList = (key: unknown) =>
  Array.isArray(key) && (key[0] === taskListKey || key[0] === recentTasksKey);
