import {
  DownloadType,
  capturedXIdentity,
  capturedContextKey,
  type CapturedSourceContext,
  type CapturedStreamKind,
} from "@mediago/shared-common";
import type { SourceData } from "@/store/browser";

export type SourceGroup = "all" | "stream" | "file" | "platform";

export function sourceGroup(type: DownloadType): Exclude<SourceGroup, "all"> {
  if (type === DownloadType.m3u8) return "stream";
  if (type === DownloadType.direct) return "file";
  return "platform";
}

export function sourceHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

export function sourceFilename(raw: string) {
  try {
    return decodeURIComponent(new URL(raw).pathname.split("/").pop() || "");
  } catch {
    return "";
  }
}

export function sourceDownloadName(title: string) {
  // Captions can be much longer than a Windows filename component. Keep full
  // text for identification, and bound only the suggested download name.
  return Array.from(title.trim()).slice(0, 60).join("");
}

export function filterSources(
  sources: SourceData[],
  query: string,
  group: SourceGroup,
  contexts: Record<string, CapturedSourceContext> = {},
): SourceData[] {
  const search = query.trim().toLocaleLowerCase();
  return sources.filter((item) => {
    const context = contexts[capturedContextKey(item) || ""];
    return (
      (group === "all" || sourceGroup(item.type) === group) &&
      (!search ||
        `${item.name}\n${item.url}\n${context?.title || ""}\n${context?.author || ""}`
          .toLocaleLowerCase()
          .includes(search))
    );
  });
}

export interface CapturedVariant {
  key: string;
  height?: number;
  width?: number;
  type: SourceData["type"];
  format?: string;
  codec?: string;
  kind?: CapturedStreamKind;
  bitrate?: number;
  requests: SourceData[];
}
export interface CapturedGroup {
  key: string;
  variants: CapturedVariant[];
  requests: SourceData[];
}

export function isAuxiliarySource(item: SourceData): boolean {
  if (sourceGroup(item.type) === "platform") return false;
  try {
    const path = new URL(item.url).pathname;
    // A hint only: these remain available in an expandable list, never deleted.
    return /(?:^|\/)(?:init|segment|seg|chunk|fragment)(?:[-_.]?\d+)?\.(?:mp4|m4a|m4s|ts|aac)$/i.test(
      path,
    );
  } catch {
    return false;
  }
}

export function groupCapturedSources(sources: SourceData[]): {
  groups: CapturedGroup[];
  auxiliary: SourceData[];
} {
  const groups = new Map<string, CapturedGroup>();
  const auxiliary: SourceData[] = [];
  for (const item of sources) {
    if (isAuxiliarySource(item)) {
      auxiliary.push(item);
      continue;
    }
    let groupKey = JSON.stringify([item.type, item.url]);
    let variantKey = groupKey;
    let width: number | undefined, height: number | undefined;
    let format: string | undefined, codec: string | undefined;
    let kind: CapturedStreamKind | undefined, bitrate: number | undefined;
    try {
      const url = new URL(item.url);
      const media = capturedXIdentity(item.url);
      if (
        url.hostname === "video.twimg.com" &&
        !url.username &&
        !url.password &&
        !url.port &&
        ["https:", "http:"].includes(url.protocol) &&
        media &&
        sourceGroup(item.type) !== "platform"
      ) {
        // The stable CDN media ID establishes identity. Only known refresh
        // parameters are ignored in this display key; the actual URL is untouched.
        const transient = new Set([
          "tag",
          "token",
          "expires",
          "expire",
          "signature",
          "sig",
          "policy",
          "key-pair-id",
          "v",
          "variant_version",
        ]);
        const identityQuery = [...url.searchParams].filter(
          ([key]) => !transient.has(key.toLowerCase()),
        );
        groupKey = JSON.stringify([
          "x",
          item.documentURL,
          media.family,
          media.id,
          identityQuery,
        ]);
        width = media.width;
        height = media.height;
        codec = media.codec;
        format = media.format;
        kind = media.kind;
        bitrate = media.bitrate;
        variantKey = JSON.stringify([
          item.type,
          width,
          height,
          codec || "",
          kind,
          bitrate,
          width && height ? "" : url.pathname,
        ]);
      }
    } catch {
      /* Unknown addresses stay independent and preserve their bytes. */
    }
    let group = groups.get(groupKey);
    if (!group) {
      group = { key: groupKey, variants: [], requests: [] };
      groups.set(groupKey, group);
    }
    group.requests.push(item);
    let variant = group.variants.find((v) => v.key === variantKey);
    if (!variant) {
      variant = {
        key: variantKey,
        width,
        height,
        type: item.type,
        format,
        codec,
        kind,
        bitrate,
        requests: [],
      };
      group.variants.push(variant);
    }
    variant.requests.push(item);
  }
  const priority = { master: 0, file: 1, playlist: 2, video: 3, audio: 4 };
  for (const group of groups.values())
    group.variants.sort(
      (a, b) =>
        priority[a.kind || "file"] - priority[b.kind || "file"] ||
        (b.height || 0) - (a.height || 0) ||
        (b.bitrate || 0) - (a.bitrate || 0),
    );
  return { groups: [...groups.values()], auxiliary };
}
