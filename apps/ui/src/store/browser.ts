import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import {
  DownloadType,
  type CapturedPageSnapshot,
} from "@mediago/shared-common";
import { subscribeWithSelector } from "zustand/middleware";

export enum PageMode {
  Default = "default",
  Browser = "browser",
}

export enum BrowserStatus {
  Default = "default",
  Loaded = "loaded",
  Loading = "loading",
  Failed = "failed",
}

export interface SourceData {
  id: number;
  url: string;
  documentURL: string;
  name: string;
  type: DownloadType;
  headers?: string;
  captureGeneration?: number;
}

const initialState: BrowserStore = {
  mode: PageMode.Default,
  url: "",
  title: "",
  status: BrowserStatus.Default,
  errMsg: "",
  errCode: 0,
  sources: [],
};

type Actions = {
  setBrowserStore: (values: Partial<BrowserStore>) => void;
  startNavigation: (url: string) => void;
  addSource: (source: SourceData) => void;
  deleteSource: (url: string) => void;
  setSources: (sources: SourceData[]) => void;
  clearSources: () => void;
  captureGeneration: number;
  capturePending: boolean;
  captureEditRevision: number;
  beginCapture: (snapshot: CapturedPageSnapshot) => void;
  restoreCapture: (
    snapshot: CapturedPageSnapshot,
    editRevision?: number,
  ) => boolean;
};

export const useBrowserStore = create<BrowserStore & Actions>()(
  immer(
    subscribeWithSelector((set) => ({
      ...initialState,
      captureGeneration: 0,
      capturePending: false,
      captureEditRevision: 0,
      beginCapture: (snapshot) =>
        set((state) => {
          if (snapshot.generation <= state.captureGeneration) return;
          state.captureGeneration = snapshot.generation;
          state.capturePending = false;
          state.sources = [];
        }),
      restoreCapture: (snapshot, editRevision) => {
        let restored = false;
        set((state) => {
          if (
            snapshot.generation < state.captureGeneration ||
            state.capturePending ||
            (editRevision !== undefined &&
              editRevision !== state.captureEditRevision)
          )
            return;
          const current =
            snapshot.generation === state.captureGeneration
              ? state.sources
              : [];
          const merged = new Map(
            [...snapshot.sources, ...current].map((item) => [item.url, item]),
          );
          state.captureGeneration = snapshot.generation;
          state.sources = Array.from(merged.values(), (item, index) =>
            Object.assign({}, item, { id: index + 1 }),
          );
          restored = true;
        });
        return restored;
      },
      setBrowserStore: (values) =>
        set((state) => {
          Object.keys(values).forEach((key) => {
            if (values[key] !== null && values[key] !== undefined) {
              state[key] = values[key] as never;
            }
          });
        }),
      startNavigation: (url) =>
        set((state) => {
          state.url = url;
          state.mode = PageMode.Browser;
          state.status = BrowserStatus.Loading;
          state.sources = [];
          state.capturePending = true;
          state.errMsg = "";
          state.errCode = 0;
        }),
      addSource: (source) =>
        set((state) => {
          if (
            state.capturePending ||
            (source.captureGeneration !== undefined &&
              source.captureGeneration !== state.captureGeneration)
          )
            return;
          if (!state.sources.some((s: SourceData) => s.url === source.url)) {
            state.sources.push({
              ...source,
              id: state.sources.length + 1,
            });
          }
        }),
      deleteSource: (url) =>
        set((state) => {
          state.captureEditRevision++;
          state.sources = state.sources.filter(
            (item: SourceData) => item.url !== url,
          );
        }),
      setSources: (sources) =>
        set((state) => {
          state.sources = sources;
        }),
      clearSources: () =>
        set((state) => {
          state.captureEditRevision++;
          state.sources = [];
        }),
    })),
  ),
);

/** Full selector — use only when all fields are needed */
export const browserStoreSelector = (state: BrowserStore & Actions) => {
  return {
    mode: state.mode,
    url: state.url,
    title: state.title,
    status: state.status,
    errMsg: state.errMsg,
    errCode: state.errCode,
    sources: state.sources,
  };
};

/** Navigation-only selector — url/title/status/mode (no sources) */
export const browserNavSelector = (state: BrowserStore & Actions) => ({
  url: state.url,
  title: state.title,
  status: state.status,
  mode: state.mode,
});

/** Sources-only selector */
export const browserSourcesSelector = (state: BrowserStore & Actions) => ({
  sources: state.sources,
});

/** Error-only selector */
export const browserErrorSelector = (state: BrowserStore & Actions) => ({
  status: state.status,
  errMsg: state.errMsg,
  errCode: state.errCode,
});

export const setBrowserSelector = (state: BrowserStore & Actions) => {
  return {
    setBrowserStore: state.setBrowserStore,
    startNavigation: state.startNavigation,
    addSource: state.addSource,
    deleteSource: state.deleteSource,
    setSources: state.setSources,
    clearSources: state.clearSources,
    beginCapture: state.beginCapture,
    restoreCapture: state.restoreCapture,
  };
};
