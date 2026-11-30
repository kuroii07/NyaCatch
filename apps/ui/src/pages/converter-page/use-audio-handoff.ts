import { useMediaHandoff } from "@/hooks/use-media-handoff";

// Keep the existing shortcut API; all destinations share one transaction lock.
export function useAudioHandoff() {
  const { send, sending } = useMediaHandoff();
  return {
    send: (paths: string[]) => send("audio", paths, { audioShortcut: true }),
    sending,
  };
}
