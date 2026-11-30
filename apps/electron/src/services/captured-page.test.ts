import assert from "node:assert/strict";
import test from "node:test";
import { DownloadType } from "@mediago/shared-common";
import { CapturedPage } from "./captured-page";

const documentURL = "https://example.com/feed";
const source = {
  url: "https://cdn.example.com/a.mp4?sig=a%2Bb#keep",
  documentURL,
  type: DownloadType.direct,
  name: "Video",
  headers: '["Referer:https://example.com/feed"]',
};

test("same-URL reload starts a fresh capture generation without old requests", () => {
  const page = new CapturedPage();
  const first = page.begin(documentURL);
  page.add(source);
  const second = page.begin(documentURL);
  assert.equal(second.generation, first.generation + 1);
  assert.deepEqual(second.sources, []);
  assert.equal(
    page.add({ ...source, documentURL: "https://example.com/old" }),
    undefined,
  );
});

test("list restoration keeps original URLs and headers, independent of renderer deletion", () => {
  const page = new CapturedPage();
  page.begin(documentURL);
  const item = page.add(source);
  assert.ok(item);
  const snapshot = page.snapshot();
  snapshot.sources.length = 0;
  assert.equal(page.snapshot().sources.length, 1);
  assert.equal(page.snapshot().sources[0].url, source.url);
  assert.equal(page.snapshot().sources[0].headers, source.headers);
  assert.equal(page.add(source), undefined);
  page.updateURL(documentURL);
  assert.equal(page.snapshot().sources.length, 1);
  page.begin("");
  assert.equal(page.add(source), undefined);
});
