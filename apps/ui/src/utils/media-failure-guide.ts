import type { MediaParseFailure } from "./media-parse";

export type MediaFailureKind =
  | "drm"
  | "timeout"
  | "network"
  | "rate-limit"
  | "restricted"
  | "unavailable"
  | "unsupported"
  | "service"
  | "verification"
  | "unknown";

export function mediaFailureKind(
  message: string,
  failure?: MediaParseFailure,
): MediaFailureKind {
  const attempts = Array.isArray(failure?.attempts)
    ? failure.attempts.filter(
        (a) => a && typeof a.message === "string" && typeof a.kind === "string",
      )
    : [];
  const text = [message, ...attempts.map((a) => a.message)].join("\n");
  if (/\bDRM\b|FairPlay|Widevine|com\.apple\.streamingkeydelivery/i.test(text))
    return "drm";
  const marker = "; anonymous X fallback failed: ";
  const markerIndex = message.lastIndexOf(marker);
  if (!attempts.length && markerIndex >= 0)
    return mediaFailureKind(message.slice(markerIndex + marker.length));
  const last = attempts[attempts.length - 1];
  if (
    last &&
    [
      "timeout",
      "network",
      "rate-limit",
      "restricted",
      "unavailable",
      "unsupported",
      "service",
      "verification",
    ].includes(last.kind)
  )
    return last.kind as MediaFailureKind;
  if (/timed.?out|timeout|deadline exceeded|ERR_TIMED_OUT/i.test(text))
    return "timeout";
  if (/\b429\b|rate.limit|too many requests/i.test(text)) return "rate-limit";
  if (
    /\b(401|403|412)\b|sign.in|logged.in|login|cookies|authentication|required.password|password.protected|private (?:video|tweet)|forbidden|geo.?restrict/i.test(
      text,
    )
  )
    return "restricted";
  if (
    /\b404\b|does not exist|no longer (?:available|present)|has been (?:removed|deleted)|post unavailable|video unavailable|selected X attachment/i.test(
      text,
    )
  )
    return "unavailable";
  if (
    /unsupported|no (?:video )?formats? (?:found|available)|format.{0,30}not available|no downloadable (?:video|audio)/i.test(
      text,
    )
  )
    return "unsupported";
  if (
    /\b(502|503|504)\b|invalid public X response|response (?:does not match|exceeds)/i.test(
      text,
    )
  )
    return "service";
  if (/ffprobe|verification failed|tracks could not be verified/i.test(text))
    return "verification";
  if (
    /network|failed to fetch|could not fetch|connection|name resolution|dns|tls|ssl|proxy|ERR_(?:CONNECTION|NAME_NOT_RESOLVED|NETWORK)/i.test(
      text,
    )
  )
    return "network";
  return "unknown";
}

export function mediaFailureGuidance(
  message: string,
  failure?: MediaParseFailure,
) {
  const kind = mediaFailureKind(message, failure);
  return {
    kind,
    title: `meTitle_${kind}`,
    hint: `meHint_${kind}`,
    retry: [
      "timeout",
      "network",
      "service",
      "verification",
      "rate-limit",
      "unknown",
    ].includes(kind),
    retryLabel: kind === "rate-limit" ? "meRetryLater" : "xpRetry",
  };
}
