import type { DownloadType } from "../types";

export interface CapturedRequest {
  url: string;
  documentURL: string;
  name: string;
  type: DownloadType;
  headers?: string;
  captureGeneration?: number;
}

export interface CapturedPageSnapshot {
  generation: number;
  documentURL: string;
  sources: CapturedRequest[];
  loading?: boolean;
}

export interface CapturedSourceContext {
  mediaKey: string;
  documentURL: string;
  poster: string;
  title?: string;
  author?: string;
  postURL?: string;
}

export type CapturedStreamKind =
  | "master"
  | "video"
  | "audio"
  | "file"
  | "playlist";

export function capturedXIdentity(raw: string) {
  try {
    const url = new URL(raw);
    const match =
      /^\/(amplify_video|ext_tw_video)\/([0-9]{10,24})\/(?:pu\/)?(vid|pl|aud)\//.exec(
        url.pathname,
      );
    if (
      url.hostname !== "video.twimg.com" ||
      url.username ||
      url.password ||
      url.port ||
      !["https:", "http:"].includes(url.protocol) ||
      !match
    )
      return;
    const size = /\/(\d{2,5})x(\d{2,5})(?:\/|\.)/.exec(url.pathname);
    const kind: CapturedStreamKind =
      match[3] === "aud" || /\/pl\/mp4a\//i.test(url.pathname)
        ? "audio"
        : match[3] === "pl"
          ? /\/pl\/[^/]+\.m3u8$/i.test(url.pathname)
            ? "master"
            : /\/pl\/(?:avc1|h264|hev1|hvc1|av01|vp9)\//i.test(url.pathname)
              ? "video"
              : "playlist"
          : /\/vid\/[^/]+\/0\/0\//i.test(url.pathname)
            ? "video"
            : "file";
    const bitrate = /\/(?:aud|pl)\/mp4a\/(?:0\/0\/)?([0-9]{4,7})\//i.exec(
      url.pathname,
    );
    return {
      key: `${match[1]}:${match[2]}`,
      family: match[1],
      id: match[2],
      kind,
      bitrate: bitrate ? Number(bitrate[1]) : undefined,
      width: size ? Number(size[1]) : undefined,
      height: size ? Number(size[2]) : undefined,
      codec: /\/(avc1|h264|hev1|hvc1|av01|vp9|mp4a)\//i
        .exec(url.pathname)?.[1]
        ?.toUpperCase(),
      format: /\.(mp4|m3u8|webm)(?:$)/i.exec(url.pathname)?.[1]?.toUpperCase(),
    };
  } catch {
    return;
  }
}

export function capturedContextKey(source: {
  url: string;
  documentURL: string;
}) {
  const identity = capturedXIdentity(source.url);
  return identity
    ? JSON.stringify([source.documentURL, identity.key])
    : undefined;
}
