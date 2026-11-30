import { useEffect, useRef, useState } from "react";
import { App } from "antd";
import { LoaderCircle, Volume2, VolumeX, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getConfig, setConfigValue } from "@/api/config";
import { onConfigChanged } from "@/api/events";
import { Tooltip } from "@/components/tooltip";
import { useAppStore } from "@/store/app";
import {
  saveSettings,
  useSettingsWorkspace,
} from "../../setting-page/settings-workspace";

export function BrowserAudioControl() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const muted = useAppStore((state) => state.audioMuted);
  const saving = useSettingsWorkspace((state) => state.saving);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(false);
  const revision = useRef(0);
  const running = useRef(false);

  async function read() {
    const ticket = revision.current;
    try {
      const config = await getConfig();
      if (!mounted.current || ticket !== revision.current) return;
      if (typeof config.audioMuted !== "boolean")
        throw Error("Unknown audio setting");
      useAppStore.getState().setAppStore({ audioMuted: config.audioMuted });
      setReady(true);
    } catch {
      if (mounted.current && ticket === revision.current) setReady(false);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    const off = onConfigChanged((_event, change) => {
      if (change.key !== "audioMuted" || typeof change.value !== "boolean")
        return;
      revision.current++;
      useAppStore.getState().setAppStore({ audioMuted: change.value });
      setReady(true);
    });
    void read();
    return () => {
      mounted.current = false;
      revision.current++;
      off();
    };
  }, []);

  async function toggle() {
    if (running.current || saving || loading) return;
    running.current = true;
    setLoading(true);
    try {
      if (!ready) {
        await read();
        return;
      }
      const next = !useAppStore.getState().audioMuted;
      const saved = await saveSettings(
        { audioMuted: next },
        () => setConfigValue("audioMuted", next),
        getConfig,
        (values) => {
          if (typeof values.audioMuted === "boolean")
            useAppStore
              .getState()
              .setAppStore({ audioMuted: values.audioMuted });
        },
      );
      // Also confirm successful acknowledgements: another window can change this
      // preference while the write is in flight. A later event wins over this read.
      await read();
      if (!saved && mounted.current) message.error(t("sSaveFailed"));
    } finally {
      running.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  const busy = loading || saving;
  const label = !ready
    ? "seAudioUnknown"
    : muted
      ? "seAudioMuted"
      : "seAudioOn";
  return (
    <Tooltip
      title={t(
        !ready
          ? "seAudioReadHint"
          : muted
            ? "seAudioEnableHint"
            : "seAudioMuteHint",
      )}
    >
      <button
        type="button"
        className={`wb-secondary se-device se-audio${ready && muted ? " is-muted" : ""}`}
        data-testid="source-audio"
        aria-pressed={ready ? muted : undefined}
        aria-busy={busy}
        aria-label={t(label)}
        disabled={busy}
        onClick={() => void toggle()}
      >
        {busy ? (
          <LoaderCircle size={16} aria-hidden="true" />
        ) : !ready ? (
          <RotateCcw size={16} aria-hidden="true" />
        ) : muted ? (
          <VolumeX size={16} aria-hidden="true" />
        ) : (
          <Volume2 size={16} aria-hidden="true" />
        )}
        <span>{t(label)}</span>
      </button>
    </Tooltip>
  );
}
