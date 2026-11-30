import { useMediaHandoff } from "@/hooks/use-media-handoff";
import { filenameForPath } from "../converter-page/converter-model";

export function defaultMergeName(file: string) {
  return (
    Array.from(filenameForPath(file).replace(/\.[^.]+$/, ""))
      .slice(0, 70)
      .join("") + "-merged"
  );
}
export function useMergeHandoff() {
  const { send, sending } = useMediaHandoff();
  return { send: (paths: string[]) => send("merge", paths), sending };
}
