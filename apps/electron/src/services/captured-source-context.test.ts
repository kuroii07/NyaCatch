import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import {
  capturedXIdentity,
  capturedContextKey,
} from "../../../../packages/shared/common/src/sniff/captured-source";
import {
  sourceContextScript,
  validatedSourceContexts,
  isXPage,
} from "./captured-source-context";

const documentURL = "https://x.com/home";
const id = "1234567890123456789";
const poster = `https://pbs.twimg.com/amplify_video_thumb/${id}/img/sample.jpg?name=small`;
const item = {
  mediaKey: `amplify_video:${id}`,
  poster,
  title: "First post",
  author: "Author @sample",
  postURL: `https://x.com/sample/status/${id}`,
};
test("identity uses the exact CDN family and stable ID, keeping raw URLs untouched", () => {
  const raw = `https://video.twimg.com/amplify_video/${id}/vid/avc1/1280x720/movie.mp4?token=a%2Bb#keep`;
  const identity = capturedXIdentity(raw);
  assert.ok(identity);
  assert.equal(identity.key, item.mediaKey);
  assert.equal(identity.width, 1280);
  assert.equal(identity.height, 720);
  assert.equal(identity.format, "MP4");
  assert.equal(identity.codec, "AVC1");
  assert.equal(
    capturedXIdentity(
      `https://video.twimg.com/ext_tw_video/${id}/pu/vid/640x360/clip.mp4`,
    )?.key,
    `ext_tw_video:${id}`,
  );
  assert.equal(
    capturedXIdentity(
      `https://video.twimg.com/ext_tw_video/${id}/pu/pl/master.m3u8`,
    )?.format,
    "M3U8",
  );
  assert.notEqual(
    capturedContextKey({ url: raw, documentURL }),
    capturedContextKey({ url: raw, documentURL: documentURL + "?other=1" }),
  );
  for (const bad of [
    raw.replace("video.twimg.com", "video.twimg.com.evil.invalid"),
    raw.replace("https://", "https://user@"),
    raw.replace(".com/", ".com:8443/"),
    "blob:https://x.com/one",
  ])
    assert.equal(capturedXIdentity(bad), undefined);
});
test("context validation bounds text and refuses mismatched posters, unsafe sources and guessed post authors", () => {
  const contexts = validatedSourceContexts(
    [
      item,
      { ...item, mediaKey: "amplify_video:9999999999999999999" },
      { ...item, poster: poster.replace("pbs.twimg.com", "evil.invalid") },
    ],
    documentURL,
  );
  assert.equal(contexts.length, 1);
  assert.equal(contexts[0].documentURL, documentURL);
  assert.equal(contexts[0].title, item.title);
  assert.deepEqual(
    validatedSourceContexts([item], "https://x.com.evil.invalid/home"),
    [],
  );
  assert.equal(isXPage("https://user@x.com/home"), false);
  const unsafe = validatedSourceContexts(
    [{ ...item, title: "x".repeat(1000), postURL: "javascript:alert(1)" }],
    documentURL,
  )[0];
  assert.equal(unsafe.title, undefined);
  assert.equal(unsafe.author, undefined);
  assert.equal(unsafe.postURL, undefined);
  assert.equal(
    validatedSourceContexts(
      [{ ...item, title: "x".repeat(1000) }],
      documentURL,
    )[0].title?.length,
    600,
  );
});
test("conflicting rendered posts keep the matching poster without guessing text, author or post URL", () => {
  const result = validatedSourceContexts(
    [
      item,
      {
        ...item,
        title: "Different post",
        author: "Other author",
        postURL: `https://x.com/other/status/${id}`,
      },
    ],
    documentURL,
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].poster, poster);
  assert.equal(result[0].title, undefined);
  assert.equal(result[0].author, undefined);
  assert.equal(result[0].postURL, undefined);
});
test("DOM association reads each video's own poster and location never calls play or changes navigation", () => {
  let scrolls = 0,
    animations = 0;
  const card = {
    querySelector: (selector: string) =>
      selector.includes(" time")
        ? { closest: () => ({ href: item.postURL }) }
        : {
            textContent: selector.includes("tweetText")
              ? item.title
              : item.author,
          },
    scrollIntoView: () => scrolls++,
    getAnimations: () => [],
    animate: () => {
      animations++;
      return { id: "" };
    },
  };
  const video = {
    poster,
    closest: (selector: string) => (selector === "article" ? card : null),
    play: () => {
      throw Error("Must not play");
    },
  };
  const sandbox = {
    URL,
    document: {
      querySelectorAll: () => [
        video,
        { ...video, poster: "blob:https://x.com/unrelated" },
      ],
    },
  };
  const raw = runInNewContext(sourceContextScript(), sandbox);
  assert.equal(raw.length, 1);
  assert.equal(raw[0].mediaKey, item.mediaKey);
  assert.equal(raw[0].title, item.title);
  assert.equal(
    runInNewContext(sourceContextScript(item.mediaKey), sandbox),
    true,
  );
  assert.equal(scrolls, 1);
  assert.equal(animations, 1);
  assert.equal(
    runInNewContext(
      sourceContextScript("amplify_video:9999999999999999999"),
      sandbox,
    ),
    false,
  );
  assert.throws(() =>
    sourceContextScript("');fetch('https://evil.invalid')//"),
  );
});
