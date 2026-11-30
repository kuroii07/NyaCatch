import assert from "node:assert/strict";
import test from "node:test";
import {
  DownloadType,
  type CapturedPageSnapshot,
} from "@mediago/shared-common";
import { useBrowserStore } from "./browser";
import { captureRefreshMessages } from "../i18n/capture-refresh";

const request = {
  url: "https://cdn.example.com/video.mp4?sig=a%2Bb",
  documentURL: "https://example.com/feed",
  name: "video",
  type: DownloadType.direct,
  headers: '["X-Fixture:raw"]',
  captureGeneration: 1,
};
const snapshot: CapturedPageSnapshot = {
  generation: 1,
  documentURL: request.documentURL,
  sources: [request],
};
function reset() {
  useBrowserStore.setState({
    captureGeneration: 0,
    capturePending: false,
    captureEditRevision: 0,
    sources: [],
  });
  return useBrowserStore.getState();
}

test("deleted resources are restored without creating a navigation and new arrivals survive", () => {
  const store = reset();
  store.beginCapture(snapshot);
  store.addSource({ ...request, id: 1 });
  store.deleteSource(request.url);
  assert.equal(useBrowserStore.getState().sources.length, 0);
  assert.equal(store.restoreCapture(snapshot), true);
  const newer = { ...request, id: 2, url: "https://cdn.example.com/new.mp4" };
  store.addSource(newer);
  store.restoreCapture(snapshot);
  assert.deepEqual(
    useBrowserStore.getState().sources.map((item) => item.url),
    [request.url, newer.url],
  );
  assert.equal(useBrowserStore.getState().sources[0].headers, request.headers);
});

test("reload, late requests and pending snapshots cannot resurrect previous-page resources", () => {
  const store = reset();
  store.beginCapture(snapshot);
  store.restoreCapture(snapshot);
  store.startNavigation(snapshot.documentURL);
  assert.equal(store.restoreCapture(snapshot), false);
  store.addSource({ ...request, id: 1 });
  assert.equal(useBrowserStore.getState().sources.length, 0);
  store.beginCapture({ ...snapshot, generation: 2, sources: [] });
  store.addSource({ ...request, id: 1 });
  assert.equal(store.restoreCapture(snapshot), false);
  assert.equal(useBrowserStore.getState().sources.length, 0);
});

test("a deletion after refresh begins takes precedence over its late snapshot", () => {
  const store = reset();
  store.beginCapture(snapshot);
  store.restoreCapture(snapshot);
  const editRevision = useBrowserStore.getState().captureEditRevision;
  store.clearSources();
  assert.equal(store.restoreCapture(snapshot, editRevision), false);
  assert.equal(useBrowserStore.getState().sources.length, 0);
});

test("all five languages expose the same capture-refresh controls", () => {
  const keys = Object.keys(captureRefreshMessages.zh).sort();
  for (const value of Object.values(captureRefreshMessages))
    assert.deepEqual(Object.keys(value).sort(), keys);
});
