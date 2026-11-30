import type { CapturedSourceContext } from "@mediago/shared-common";

export function isXPage(raw: string) {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      ["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
}

function posterKey(raw: string) {
  try {
    const url = new URL(raw);
    const match =
      /^\/(amplify_video|ext_tw_video)_thumb\/([0-9]{10,24})\//.exec(
        url.pathname,
      );
    return url.protocol === "https:" &&
      url.hostname === "pbs.twimg.com" &&
      !url.username &&
      !url.password &&
      !url.port &&
      raw.length <= 2048 &&
      match
      ? `${match[1]}:${match[2]}`
      : undefined;
  } catch {
    return;
  }
}

export function validatedSourceContexts(
  raw: unknown,
  documentURL: string,
): CapturedSourceContext[] {
  if (!isXPage(documentURL) || !Array.isArray(raw)) return [];
  const contexts = new Map<string, CapturedSourceContext>();
  const ambiguous = new Set<string>();
  const text = (value: unknown, limit: number) =>
    typeof value === "string"
      ? value
          .replace(/\p{Cc}/gu, " ")
          .trim()
          .slice(0, limit) || undefined
      : undefined;
  for (const candidate of raw.slice(0, 80)) {
    if (!candidate || typeof candidate !== "object") continue;
    const item = candidate as Record<string, unknown>;
    if (
      typeof item.poster !== "string" ||
      posterKey(item.poster) !== item.mediaKey
    )
      continue;
    const mediaKey = posterKey(item.poster);
    if (!mediaKey) continue;
    let postURL: string | undefined;
    if (typeof item.postURL === "string" && isXPage(item.postURL)) {
      const url = new URL(item.postURL);
      if (
        /^\/[a-zA-Z0-9_]{1,30}\/status\/[0-9]{10,24}\/?$/.test(url.pathname) &&
        !url.search &&
        !url.hash
      )
        postURL = url.href;
    }
    const context: CapturedSourceContext = {
      mediaKey,
      documentURL,
      poster: item.poster,
      title: postURL ? text(item.title, 600) : undefined,
      author: postURL ? text(item.author, 120) : undefined,
      postURL,
    };
    const before = contexts.get(mediaKey);
    if (
      before &&
      (before.postURL !== context.postURL ||
        before.title !== context.title ||
        before.author !== context.author)
    )
      ambiguous.add(mediaKey);
    if (!before) contexts.set(mediaKey, context);
  }
  for (const key of ambiguous) {
    const item = contexts.get(key);
    if (item) {
      delete item.title;
      delete item.author;
      delete item.postURL;
    }
  }
  return [...contexts.values()];
}

// This script reads only currently rendered video cards. A poster's exact stable
// media ID establishes identity; nearby text, order and URL fragments never do.
export function sourceContextScript(locate?: string) {
  if (
    locate !== undefined &&
    !/^(amplify_video|ext_tw_video):[0-9]{10,24}$/.test(locate)
  )
    throw Error("Invalid captured media identity");
  return `(() => {
    const locate=${JSON.stringify(locate ?? null)};
    const keyOf=raw=>{try{const u=new URL(raw);const m=/^\\/(amplify_video|ext_tw_video)_thumb\\/([0-9]{10,24})\\//.exec(u.pathname);return u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&!u.username&&!u.password&&!u.port&&m?m[1]+':'+m[2]:null;}catch{return null;}};
    const found=[];
    for(const video of [...document.querySelectorAll('video')].slice(0,80)){
      const poster=video.poster,mediaKey=keyOf(poster);if(!mediaKey)continue;
      const card=video.closest('article');
      if(locate===mediaKey){
        const target=card||video;
        target.scrollIntoView({block:'center',behavior:'instant'});
        for(const animation of target.getAnimations())if(animation.id==='nyacatch-captured-source')animation.cancel();
        const animation=target.animate([{outline:'3px solid #F2CA46',outlineOffset:'3px'},{outline:'3px solid #F2CA46',outlineOffset:'3px'}],{duration:1800});
        animation.id='nyacatch-captured-source';
        return true;
      }
      const quoted=video.closest('[data-testid="quoteTweet"]');
      const time=card?.querySelector('a[href*="/status/"] time');
      const link=time?.closest('a');
      found.push({mediaKey,poster,postURL:quoted?undefined:link?.href,title:quoted?undefined:card?.querySelector('[data-testid="tweetText"]')?.textContent,author:quoted?undefined:card?.querySelector('[data-testid="User-Name"]')?.textContent});
    }
    return locate?false:found;
  })()`;
}
