import {
  createElement,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { App } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { usePlatform } from "./use-platform";
import { isWeb } from "@/utils";
import { useConverterWorkspace } from "@/store/converter-workspace";
import { useTrimWorkspace } from "@/store/trim-workspace";
import { useMergeWorkspace } from "@/store/merge-workspace";
import { useCompressionWorkspace } from "@/store/compress-workspace";
import { useCaptureWorkspace } from "@/store/capture-workspace";
import { useMuxWorkspace } from "@/store/mux-workspace";
import {
  createHandoffGate,
  HandoffError,
  singleHandoffTarget,
  transactHandoff,
  type HandoffChoice,
  type HandoffDrafts,
  type HandoffOptions,
  type HandoffPort,
  type MediaHandoffTarget,
} from "@/lib/media-handoff";

const gate = createHandoffGate();
function draftPort<T>(store: {
  getState: () => {
    draft: T & { locked: boolean };
    busy: boolean;
    save: (update: (draft: T) => T) => boolean;
  };
}): HandoffPort<T> {
  return {
    read: () => {
      const state = store.getState();
      return { value: state.draft, blocked: state.busy || state.draft.locked };
    },
    save: (update) => store.getState().save(update),
  };
}
export function mediaHandoffPort<K extends MediaHandoffTarget>(
  target: K,
): HandoffPort<HandoffDrafts[K]> {
  let port: unknown;
  switch (target) {
    case "video":
    case "audio":
    case "image":
      port = {
        read: () => {
          const state = useConverterWorkspace.getState();
          return {
            value: state.workspace,
            blocked:
              state.storageError ||
              state.submitting ||
              state.workspace.submission !== "idle",
          };
        },
        save: useConverterWorkspace.getState().save,
      };
      break;
    case "trim":
      port = draftPort(useTrimWorkspace);
      break;
    case "merge":
      port = draftPort(useMergeWorkspace);
      break;
    case "compress":
      port = draftPort(useCompressionWorkspace);
      break;
    case "frame":
    case "gif":
      port = draftPort(useCaptureWorkspace);
      break;
    case "mux":
      port = draftPort(useMuxWorkspace);
      break;
  }
  return port as HandoffPort<HandoffDrafts[K]>;
}
const stores = [
  useConverterWorkspace,
  useTrimWorkspace,
  useMergeWorkspace,
  useCompressionWorkspace,
  useCaptureWorkspace,
  useMuxWorkspace,
];
function subscribe(listener: () => void) {
  const unsubscribers = [
    gate.subscribe(listener),
    ...stores.map((store) => store.subscribe(listener)),
  ];
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
}
function statusSnapshot() {
  return [
    gate.busy(),
    ...["video", "trim", "merge", "compress", "frame", "mux"].map(
      (target) => mediaHandoffPort(target as MediaHandoffTarget).read().blocked,
    ),
    useMuxWorkspace.getState().draft.mode,
  ].join(":");
}
export function useMediaHandoff() {
  const { t } = useTranslation(),
    { message, modal } = App.useApp(),
    { shell } = usePlatform();
  const navigate = useNavigate(),
    location = useLocation();
  useSyncExternalStore(subscribe, statusSnapshot, statusSnapshot);
  const epoch = useRef(0),
    active = useRef<symbol | undefined>(undefined);
  const dismiss = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(
    () => () => {
      epoch.current++;
      dismiss.current?.();
      if (active.current) gate.release(active.current);
      active.current = undefined;
    },
    [location.key],
  );

  function sourceReason(paths: string[]) {
    if (isWeb) return "mhDesktop";
    if (gate.busy()) return "mhSending";
    if (!paths.length || paths.some((path) => !path)) return "mhSource";
  }
  function reason(target: MediaHandoffTarget, paths: string[]) {
    const source = sourceReason(paths);
    if (source) return source;
    if (singleHandoffTarget(target) && paths.length !== 1) return "mhSingle";
    if (mediaHandoffPort(target).read().blocked) return "mhLocked";
    if (target === "mux" && useMuxWorkspace.getState().draft.mode !== "remux")
      return "mhMuxMode";
  }
  async function send(
    target: MediaHandoffTarget,
    paths: string[],
    options?: HandoffOptions,
  ) {
    const problem = reason(target, paths);
    if (problem) {
      message.warning(t(problem));
      return;
    }
    const ticket = gate.acquire();
    if (!ticket) return;
    active.current = ticket;
    const generation = ++epoch.current;
    const alive = () => generation === epoch.current;
    try {
      const saved = await transactHandoff({
        target,
        paths,
        port: mediaHandoffPort(target),
        alive,
        options,
        check: (batch) => shell.checkFiles(batch, true),
        choose: (single) =>
          new Promise<HandoffChoice>((resolve) => {
            let settled = false;
            const finish = (choice: HandoffChoice) => {
              if (settled) return;
              settled = true;
              dismiss.current = undefined;
              resolve(choice);
              dialog.destroy();
            };
            const dialog = modal.confirm({
              title: t("mhConfirmTitle"),
              content: t(single ? "mhReplaceHint" : "mhAppendHint"),
              okText: t(single ? "mhReplace" : "mhAppend"),
              cancelText: t("cancel"),
              onOk: () => {
                finish(single ? "replace" : "append");
              },
              onCancel: () => {
                finish("cancel");
              },
              footer: single
                ? undefined
                : (_, { OkBtn, CancelBtn }) =>
                    createElement(
                      "div",
                      { className: "media-handoff-confirm-actions" },
                      createElement(CancelBtn),
                      createElement(
                        "button",
                        {
                          type: "button",
                          className: "wb-secondary",
                          onClick: () => finish("replace"),
                        },
                        t("mhReplace"),
                      ),
                      createElement(OkBtn),
                    ),
            });
            dismiss.current = () => finish("cancel");
          }),
      });
      if (!saved || !alive()) return;
      message.success(t("mhSent"));
      navigate(
        target === "video" || target === "audio" || target === "image"
          ? "/converter"
          : target === "frame" || target === "gif"
            ? "/capture"
            : `/${target}`,
      );
    } catch (error) {
      if (alive())
        message.error(
          t(error instanceof HandoffError ? error.message : "mhInvalid"),
        );
    } finally {
      gate.release(ticket);
      if (active.current === ticket) active.current = undefined;
    }
  }
  return { send, sending: gate.busy(), reason, sourceReason };
}
