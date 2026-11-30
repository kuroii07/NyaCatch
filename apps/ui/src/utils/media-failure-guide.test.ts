import test from "node:test";
import assert from "node:assert/strict";
import { mediaFailureKind, mediaFailureGuidance } from "./media-failure-guide";
import { sourceExperienceMessages } from "../i18n/source-experience";

test("actionable guidance separates restrictions, DRM, expired resources and transient failures", () => {
  for (const [message, kind, retry] of [
    ["This format is DRM protected; use cookies", "drm", false],
    ["FairPlay SAMPLE-AES", "drm", false],
    ["Sign in to confirm you are not a bot", "restricted", false],
    ["Fresh cookies are needed", "restricted", false],
    ["HTTP Error 404: Not found", "unavailable", false],
    ["Video does not exist", "unavailable", false],
    ["Unsupported URL", "unsupported", false],
    ["No video formats found", "unsupported", false],
    ["Connection reset", "network", true],
    ["net::ERR_NAME_NOT_RESOLVED", "network", true],
    ["HTTP Error 429", "rate-limit", true],
    ["HTTP Error 503", "service", true],
    ["context deadline exceeded", "timeout", true],
    ["ffprobe verification failed", "verification", true],
  ] as const) {
    assert.equal(mediaFailureKind(message), kind);
    assert.equal(mediaFailureGuidance(message).retry, retry);
  }
});

test("the final parsing route controls recovery while explicit DRM stays protected", () => {
  const failure = {
    attempts: [
      {
        route: "primary" as const,
        kind: "restricted",
        message: "cookies required",
      },
      { route: "fallback" as const, kind: "service", message: "HTTP 503" },
    ],
  };
  assert.equal(
    mediaFailureKind("cookies required; fallback failed", failure),
    "service",
  );
  assert.equal(
    mediaFailureKind("cookies required; anonymous X fallback failed: HTTP 503"),
    "service",
  );
  assert.equal(mediaFailureKind("DRM protected", failure), "drm");
});

test("all five languages cover the same controls, guidance and placeholders", () => {
  const keys = Object.keys(sourceExperienceMessages.zh).sort();
  assert.equal(Object.keys(sourceExperienceMessages).length, 5);
  for (const messages of Object.values(sourceExperienceMessages)) {
    assert.deepEqual(Object.keys(messages).sort(), keys);
    assert.ok(Object.values(messages).every((v) => v.trim()));
    assert.match(messages.seResourceSummary, /\{\{groups\}\}/);
    assert.match(messages.seResourceSummary, /\{\{requests\}\}/);
    assert.match(messages.seRequestsDetails, /\{\{count\}\}/);
    for (const kind of [
      "drm",
      "timeout",
      "network",
      "rate-limit",
      "restricted",
      "unavailable",
      "unsupported",
      "service",
      "verification",
      "unknown",
    ]) {
      assert.ok(messages[`meTitle_${kind}`]);
      assert.ok(messages[`meHint_${kind}`]);
    }
  }
});
