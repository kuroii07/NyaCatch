import assert from "node:assert/strict";
import { test } from "node:test";
import { DownloadType, capturedContextKey } from "@mediago/shared-common";
import {
  filterSources,
  sourceGroup,
  sourceHost,
  groupCapturedSources,
  isAuxiliarySource,
  sourceDownloadName,
} from "./source-model";
import type { SourceData } from "@/store/browser";
import { sourceExtractMessages } from "../../i18n/source-extract";
import { captureIdentityMessages } from "../../i18n/capture-identity";
import { captureStreamMessages } from "../../i18n/capture-streams";

const sources: SourceData[] = [
  {
    id: 1,
    name: "中文视频",
    url: "https://cdn.example/one.m3u8?token=a%2Bb#keep",
    documentURL: "https://example/page",
    type: DownloadType.m3u8,
  },
  {
    id: 1,
    name: "Second File",
    url: "https://files.example/Two.MP4?q=1&q=2",
    documentURL: "https://example/page",
    type: DownloadType.direct,
  },
  {
    id: 2,
    name: "Platform Clip",
    url: "https://example/watch.mp4",
    documentURL: "https://example/page",
    type: DownloadType.youtubeSingle,
  },
];

test("identity labels cover five languages and matching author/text are searchable without changing source data", () => {
  const keys = Object.keys(captureIdentityMessages.zh).sort();
  for (const messages of Object.values(captureIdentityMessages)) {
    assert.deepEqual(Object.keys(messages).sort(), keys);
    assert.ok(Object.values(messages).every((value) => value.trim()));
  }
  const source: SourceData = {
    id: 1,
    url: "https://video.twimg.com/amplify_video/1234567890123456789/vid/avc1/1280x720/movie.mp4?sig=raw%2Bkeep",
    name: "Home / X",
    documentURL: "https://x.com/home",
    type: DownloadType.direct,
  };
  const key = capturedContextKey(source);
  assert.ok(key);
  const contexts = {
    [key]: {
      mediaKey: "amplify_video:1234567890123456789",
      documentURL: source.documentURL,
      poster:
        "https://pbs.twimg.com/amplify_video_thumb/1234567890123456789/img/a.jpg",
      title: "A distinct video",
      author: "Sample @creator",
    },
  };
  assert.deepEqual(filterSources([source], "@creator", "all", contexts), [
    source,
  ]);
  assert.deepEqual(filterSources([source], "distinct", "stream", contexts), []);
  assert.equal(source.name, "Home / X");
  assert.match(source.url, /sig=raw%2Bkeep$/);
});

test("long captured captions keep valid Unicode and a bounded suggested filename", () => {
  const title = "猫咪🐱".repeat(300);
  const name = sourceDownloadName(title);
  assert.equal(Array.from(name).length, 60);
  assert.equal(name, "猫咪🐱".repeat(20));
  assert.equal(sourceDownloadName(" Short title "), "Short title");
  assert.equal(title.length, "猫咪🐱".repeat(300).length);
});

test("resource filters combine type and case-insensitive name or URL without rewriting signed links", () => {
  assert.deepEqual(filterSources(sources, " CDN.EXAMPLE ", "stream"), [
    sources[0],
  ]);
  assert.deepEqual(filterSources(sources, "Second", "stream"), []);
  assert.deepEqual(filterSources(sources, "中文", "all"), [sources[0]]);
  assert.deepEqual(filterSources(sources, "q=1&q=2", "file"), [sources[1]]);
  const all = filterSources(sources, " ", "all");
  assert.deepEqual(all, sources);
  assert.strictEqual(all[0], sources[0]);
  assert.equal(all[0].url, "https://cdn.example/one.m3u8?token=a%2Bb#keep");
});

test("groups use downloader types rather than guessed extensions and preserve duplicate numeric IDs", () => {
  assert.equal(sourceGroup(DownloadType.youtubeSingle), "platform");
  assert.deepEqual(filterSources(sources, ".mp4", "platform"), [sources[2]]);
  assert.equal(filterSources(sources, "", "all").length, 3);
  assert.equal(sourceHost(sources[1].url), "files.example");
  assert.equal(sourceHost("not a URL"), "");
});

test("capture controls and empty states have complete nonempty translations in all five languages", () => {
  const keys = Object.keys(sourceExtractMessages.zh).sort();
  assert.equal(Object.keys(sourceExtractMessages).length, 5);
  for (const messages of Object.values(sourceExtractMessages)) {
    assert.deepEqual(Object.keys(messages).sort(), keys);
    assert.ok(Object.values(messages).every((value) => value.trim()));
    assert.match(messages.seCount, /\{\{count\}\}/);
    assert.match(messages.seRemoveFavorite, /\{\{name\}\}/);
  }
});

const xSource = (
  path: string,
  query = "",
  documentURL = "https://x.com/home",
): SourceData => ({
  id: 1,
  name: "X page",
  type: path.endsWith(".m3u8") ? DownloadType.m3u8 : DownloadType.direct,
  url: `https://video.twimg.com/amplify_video/2113611997199872000/${path}${query}`,
  documentURL,
  headers: "Referer: https://x.com/\r\nAuthorization: test-only",
});

test("master, video/audio playlists and MP4 audio from one X asset share a card and keep exact requests", () => {
  const master = xSource("pl/master.m3u8", "?tag=12&v=1&variant_version=1");
  const video = xSource("pl/avc1/1280x720/video.m3u8");
  const audio = xSource("pl/mp4a/128000/audio.m3u8");
  const audioMP4 = xSource("aud/mp4a/0/0/128000/audio.mp4");
  const videoMP4 = xSource("vid/avc1/0/0/1280x720/video.mp4");
  const input = [video, audio, audioMP4, videoMP4, master];
  const result = groupCapturedSources(input);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].requests.length, 5);
  assert.equal(result.groups[0].variants[0].kind, "master");
  assert.strictEqual(result.groups[0].variants[0].requests[0], master);
  assert.equal(
    result.groups[0].variants.filter((v) => v.kind === "audio").length,
    2,
  );
  assert.equal(
    result.groups[0].variants.find((v) => v.requests.includes(audioMP4))
      ?.bitrate,
    128000,
  );
  assert.deepEqual(result.groups[0].requests, input);
  assert.match(master.url, /tag=12&v=1&variant_version=1$/);
  assert.equal(
    groupCapturedSources([master, { ...video, url: video.url + "?start=1" }])
      .groups.length,
    2,
  );
  assert.equal(
    groupCapturedSources([
      master,
      { ...video, documentURL: "https://x.com/other" },
    ]).groups.length,
    2,
  );
});

test("stream roles and folded requests have complete five-language labels", () => {
  const keys = Object.keys(captureStreamMessages.zh).sort();
  for (const messages of Object.values(captureStreamMessages)) {
    assert.deepEqual(Object.keys(messages).sort(), keys);
    assert.ok(Object.values(messages).every((value) => value.trim()));
    assert.match(messages.seRequestsAndTracks, /\{\{count\}\}/);
  }
});

test("known media IDs combine refresh requests and preserve every exact original request", () => {
  const a = xSource("vid/avc1/1280x720/one.mp4", "?token=a%2Bb&tag=14#keep"),
    b = xSource("vid/avc1/1280x720/one.mp4", "?token=c%2Fd&tag=14#keep"),
    hd = xSource("vid/avc1/1920x1080/two.mp4"),
    stream = xSource("pl/master.m3u8");
  const raw = [a, b, hd, stream];
  raw.forEach(Object.freeze);
  const result = groupCapturedSources(raw);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].variants.length, 3);
  assert.equal(result.groups[0].variants[0].kind, "master");
  assert.equal(result.groups[0].variants[1].height, 1080);
  const variant = result.groups[0].variants.find((v) => v.height === 720);
  assert.ok(variant);
  const requests = variant.requests;
  assert.strictEqual(requests[0], a);
  assert.strictEqual(requests[1], b);
  assert.equal(requests[0].url, a.url);
  assert.equal(requests[1].headers, b.headers);
  assert.deepEqual(result.groups[0].requests, raw);
});

test("unknown URLs, different pages, content parameters and lookalike hosts stay independent", () => {
  const cases = [
    [
      { ...sources[1], url: "https://cdn.example/file.mp4?token=one" },
      { ...sources[1], url: "https://cdn.example/file.mp4?token=two" },
    ],
    [
      xSource("vid/1280x720/a.mp4", "", "https://x.com/one"),
      xSource("vid/1280x720/a.mp4", "", "https://x.com/two"),
    ],
    [
      xSource("vid/1280x720/a.mp4", "?start=1"),
      xSource("vid/1280x720/a.mp4", "?start=2"),
    ],
    [
      xSource("vid/1280x720/a.mp4", "?token=one"),
      {
        ...xSource("vid/1280x720/a.mp4", "?token=two"),
        url: xSource("vid/1280x720/a.mp4", "?token=two").url.replace(
          "video.twimg.com",
          "video.twimg.com.evil.test",
        ),
      },
    ],
  ];
  for (const raw of cases)
    assert.equal(groupCapturedSources(raw).groups.length, 2);
});

test("segments are only collapsed display hints and no original resource is discarded", () => {
  const helper = {
    ...sources[1],
    url: "https://cdn.example/chunk-001.mp4?sig=keep",
  };
  const full = {
    ...sources[1],
    url: "https://cdn.example/segmentary-story.mp4",
  };
  assert.equal(isAuxiliarySource(helper), true);
  assert.equal(isAuxiliarySource(full), false);
  const result = groupCapturedSources([helper, full]);
  assert.strictEqual(result.auxiliary[0], helper);
  assert.strictEqual(result.groups[0].requests[0], full);
  assert.deepEqual(filterSources(result.auxiliary, "sig=keep", "all"), [
    helper,
  ]);
});

test("a large refreshed capture list reduces display groups without deleting requests", () => {
  const raw = Array.from({ length: 109 }, (_, i) =>
    xSource(
      `vid/avc1/${i % 2 ? "1280x720" : "1920x1080"}/clip.mp4`,
      `?token=${i}%2Bsignature`,
    ),
  );
  const result = groupCapturedSources(raw);
  assert.equal(result.groups.length, 1);
  assert.equal(result.groups[0].variants.length, 2);
  assert.equal(result.groups[0].requests.length, 109);
  assert.deepEqual(
    result.groups[0].requests.map((r) => r.url),
    raw.map((r) => r.url),
  );
});
