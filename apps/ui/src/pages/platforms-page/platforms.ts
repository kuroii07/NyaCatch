export const categories = [
  "video",
  "short",
  "social",
  "photo",
  "music",
  "live",
  "creative",
] as const;
export type SiteCategory = (typeof categories)[number];
export type PlatformRegion = "domestic" | "overseas";
export type PlatformMedia = "video" | "audio" | "image" | "cover";
export type PlatformStatus =
  | "verified"
  | "partial"
  | "engine"
  | "browser"
  | "planned";

export interface SupportedPlatform {
  id: string;
  nameKey: string;
  category: SiteCategory;
  aliases?: string[];
  region: PlatformRegion;
  media: PlatformMedia[];
  status: PlatformStatus;
  website: string;
  verifiedAt?: string;
  searchTerms: string[];
  extractorPrefix?: string;
}

export const PLATFORM_CATALOG: SupportedPlatform[] = [
  {
    id: "bilibili",
    category: "video",
    aliases: ["b23.tv"],
    nameKey: "pBilibili",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "partial",
    website: "https://www.bilibili.com/",
    verifiedAt: "2026-10-24",
    searchTerms: [
      "bilibili",
      "哔哩哔哩",
      "嗶哩嗶哩",
      "b站",
      "bili",
      "ビリビリ",
      "빌리빌리",
    ],
  },
  {
    id: "youtube",
    category: "video",
    aliases: ["youtu.be"],
    nameKey: "pYoutube",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "partial",
    website: "https://www.youtube.com/",
    verifiedAt: "2026-10-24",
    searchTerms: ["youtube", "油管", "yt", "ユーチューブ", "유튜브"],
  },
  {
    id: "x",
    category: "social",
    aliases: ["twitter.com"],
    nameKey: "pX",
    region: "overseas",
    media: ["video", "audio", "image", "cover"],
    status: "partial",
    website: "https://x.com/",
    verifiedAt: "2026-10-24",
    searchTerms: ["x", "twitter", "推特", "ツイッター", "트위터"],
  },
  {
    id: "instagram",
    category: "social",
    nameKey: "pInstagram",
    region: "overseas",
    media: ["video", "audio", "image", "cover"],
    status: "verified",
    website: "https://www.instagram.com/",
    verifiedAt: "2026-10-24",
    searchTerms: ["instagram", "ig", "ins", "照片墙", "インスタ", "인스타그램"],
  },
  {
    id: "douyin",
    category: "short",
    nameKey: "pDouyin",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "partial",
    website: "https://www.douyin.com/",
    verifiedAt: "2026-11-04",
    searchTerms: ["douyin", "抖音"],
  },
  {
    id: "xiaohongshu",
    category: "social",
    aliases: ["xhslink.com", "xhslink.cn"],
    nameKey: "pXiaohongshu",
    region: "domestic",
    media: ["video", "audio", "image", "cover"],
    status: "partial",
    website: "https://www.xiaohongshu.com/",
    verifiedAt: "2026-11-04",
    searchTerms: ["xiaohongshu", "小红书", "小紅書", "rednote", "샤오홍슈"],
  },
  {
    id: "weibo",
    category: "social",
    nameKey: "pWeibo",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://weibo.com/",
    searchTerms: ["weibo", "微博", "ウェイボー", "웨이보"],
  },
  {
    id: "zhihu",
    category: "social",
    nameKey: "pZhihu",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.zhihu.com/",
    searchTerms: ["zhihu", "知乎", "지후"],
  },
  {
    id: "qqvideo",
    category: "video",
    nameKey: "pQQVideo",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "engine",
    extractorPrefix: "vqq",
    website: "https://v.qq.com/",
    searchTerms: [
      "qqvideo",
      "vqq",
      "tencent",
      "腾讯视频",
      "騰訊視頻",
      "텐센트",
    ],
  },
  {
    id: "youku",
    category: "video",
    nameKey: "pYouku",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.youku.com/",
    searchTerms: ["youku", "优酷", "優酷", "유쿠"],
  },
  {
    id: "iqiyi",
    category: "video",
    nameKey: "pIqiyi",
    region: "domestic",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.iqiyi.com/",
    searchTerms: ["iqiyi", "爱奇艺", "愛奇藝", "아이치이"],
  },
  {
    id: "netease",
    category: "music",
    nameKey: "pNetease",
    region: "domestic",
    media: ["audio", "cover"],
    status: "engine",
    website: "https://music.163.com/",
    searchTerms: [
      "netease",
      "网易云音乐",
      "網易雲音樂",
      "163",
      "cloud music",
      "왕이",
    ],
  },
  {
    id: "tiktok",
    category: "short",
    nameKey: "pTiktok",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.tiktok.com/",
    searchTerms: ["tiktok", "tik tok", "ティックトック", "틱톡"],
  },
  {
    id: "vimeo",
    category: "video",
    nameKey: "pVimeo",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://vimeo.com/",
    searchTerms: ["vimeo", "维密欧", "ヴィメオ", "비메오"],
  },
  {
    id: "twitch",
    category: "live",
    nameKey: "pTwitch",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.twitch.tv/",
    searchTerms: ["twitch", "图奇", "圖奇", "ツイッチ", "트위치"],
  },
  {
    id: "pinterest",
    category: "photo",
    nameKey: "pPinterest",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.pinterest.com/",
    searchTerms: ["pinterest", "拼趣", "ピンタレスト", "핀터레스트"],
  },
  {
    id: "reddit",
    category: "social",
    nameKey: "pReddit",
    region: "overseas",
    media: ["video", "audio", "cover"],
    status: "engine",
    website: "https://www.reddit.com/",
    searchTerms: ["reddit", "红迪", "紅迪", "レディット", "레딧"],
  },
  {
    id: "soundcloud",
    category: "music",
    nameKey: "pSoundcloud",
    region: "overseas",
    media: ["audio", "cover"],
    status: "engine",
    website: "https://soundcloud.com/",
    searchTerms: [
      "soundcloud",
      "sound cloud",
      "声云",
      "聲雲",
      "サウンドクラウド",
      "사운드클라우드",
    ],
  },
  {
    id: "kuaishou",
    nameKey: "site_kuaishou",
    region: "domestic",
    category: "short",
    website: "https://www.kuaishou.com/",
    media: [],
    status: "browser",
    searchTerms: ["快手", "Kuaishou"],
  },
  {
    id: "acfun",
    nameKey: "site_acfun",
    region: "domestic",
    category: "video",
    website: "https://www.acfun.cn/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["AcFun", "A站"],
    extractorPrefix: "acfunvideo",
  },
  {
    id: "ixigua",
    nameKey: "site_ixigua",
    region: "domestic",
    category: "video",
    website: "https://www.ixigua.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["西瓜视频", "Ixigua", "西瓜視頻"],
  },
  {
    id: "mgtv",
    nameKey: "site_mgtv",
    region: "domestic",
    category: "video",
    website: "https://www.mgtv.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["芒果TV", "MangoTV"],
    extractorPrefix: "mangotv",
  },
  {
    id: "sohu",
    nameKey: "site_sohu",
    region: "domestic",
    category: "video",
    website: "https://tv.sohu.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["搜狐视频", "Sohu", "搜狐視頻"],
  },
  {
    id: "qqmusic",
    nameKey: "site_qqmusic",
    region: "domestic",
    category: "music",
    website: "https://y.qq.com/",
    media: ["audio", "cover"],
    status: "engine",
    searchTerms: ["QQ音乐", "QQMusic", "QQ音樂"],
  },
  {
    id: "ximalaya",
    nameKey: "site_ximalaya",
    region: "domestic",
    category: "music",
    website: "https://www.ximalaya.com/",
    media: ["audio", "cover"],
    status: "engine",
    searchTerms: ["喜马拉雅", "Ximalaya", "喜馬拉雅"],
  },
  {
    id: "douyu",
    nameKey: "site_douyu",
    region: "domestic",
    category: "live",
    website: "https://www.douyu.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["斗鱼", "Douyu", "鬥魚"],
    extractorPrefix: "douyushow",
  },
  {
    id: "huya",
    nameKey: "site_huya",
    region: "domestic",
    category: "live",
    website: "https://www.huya.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["虎牙", "Huya"],
  },
  {
    id: "pixiv",
    nameKey: "site_pixiv",
    region: "overseas",
    category: "photo",
    website: "https://www.pixiv.net/",
    media: [],
    status: "browser",
    searchTerms: ["pixiv", "P站"],
  },
  {
    id: "facebook",
    nameKey: "site_facebook",
    region: "overseas",
    category: "social",
    website: "https://www.facebook.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Facebook", "FB"],
  },
  {
    id: "dailymotion",
    nameKey: "site_dailymotion",
    region: "overseas",
    category: "video",
    website: "https://www.dailymotion.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Dailymotion"],
  },
  {
    id: "niconico",
    nameKey: "site_niconico",
    region: "overseas",
    category: "video",
    website: "https://www.nicovideo.jp/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Niconico", "ニコニコ"],
  },
  {
    id: "bluesky",
    nameKey: "site_bluesky",
    region: "overseas",
    category: "social",
    website: "https://bsky.app/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Bluesky"],
  },
  {
    id: "tumblr",
    nameKey: "site_tumblr",
    region: "overseas",
    category: "social",
    website: "https://www.tumblr.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Tumblr"],
  },
  {
    id: "vk",
    nameKey: "site_vk",
    region: "overseas",
    category: "social",
    website: "https://vk.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["VK"],
  },
  {
    id: "flickr",
    nameKey: "site_flickr",
    region: "overseas",
    category: "photo",
    website: "https://www.flickr.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Flickr"],
  },
  {
    id: "imgur",
    nameKey: "site_imgur",
    region: "overseas",
    category: "photo",
    website: "https://imgur.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Imgur"],
  },
  {
    id: "bandcamp",
    nameKey: "site_bandcamp",
    region: "overseas",
    category: "music",
    website: "https://bandcamp.com/",
    media: ["audio", "cover"],
    status: "engine",
    searchTerms: ["Bandcamp"],
  },
  {
    id: "mixcloud",
    nameKey: "site_mixcloud",
    region: "overseas",
    category: "music",
    website: "https://www.mixcloud.com/",
    media: ["audio", "cover"],
    status: "engine",
    searchTerms: ["Mixcloud"],
  },
  {
    id: "audiomack",
    nameKey: "site_audiomack",
    region: "overseas",
    category: "music",
    website: "https://audiomack.com/",
    media: ["audio", "cover"],
    status: "engine",
    searchTerms: ["Audiomack"],
  },
  {
    id: "kick",
    nameKey: "site_kick",
    region: "overseas",
    category: "live",
    website: "https://kick.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Kick"],
  },
  {
    id: "steam",
    nameKey: "site_steam",
    region: "overseas",
    category: "video",
    website: "https://store.steampowered.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Steam"],
  },
  {
    id: "steamcommunity",
    nameKey: "site_steamcommunity",
    region: "overseas",
    category: "social",
    website: "https://steamcommunity.com/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Steam Community"],
  },
  {
    id: "archive",
    nameKey: "site_archive",
    region: "overseas",
    category: "video",
    website: "https://archive.org/",
    media: ["video", "audio", "cover"],
    status: "engine",
    searchTerms: ["Internet Archive"],
    extractorPrefix: "archive.org",
  },
  {
    id: "behance",
    nameKey: "site_behance",
    region: "overseas",
    category: "creative",
    website: "https://www.behance.net/",
    media: [],
    status: "browser",
    searchTerms: ["Behance"],
  },
  {
    id: "artstation",
    nameKey: "site_artstation",
    region: "overseas",
    category: "creative",
    website: "https://www.artstation.com/",
    media: [],
    status: "browser",
    searchTerms: ["ArtStation"],
  },
  {
    id: "dribbble",
    nameKey: "site_dribbble",
    region: "overseas",
    category: "creative",
    website: "https://dribbble.com/",
    media: [],
    status: "browser",
    searchTerms: ["Dribbble"],
  },
  {
    id: "huaban",
    nameKey: "site_huaban",
    region: "domestic",
    category: "creative",
    website: "https://huaban.com/",
    media: [],
    status: "browser",
    searchTerms: ["花瓣网", "Huaban", "花瓣網"],
  },
  {
    id: "zcool",
    nameKey: "site_zcool",
    region: "domestic",
    category: "creative",
    website: "https://www.zcool.com.cn/",
    media: [],
    status: "browser",
    searchTerms: ["站酷", "ZCOOL"],
  },
  {
    id: "unsplash",
    nameKey: "site_unsplash",
    region: "overseas",
    category: "creative",
    website: "https://unsplash.com/",
    media: [],
    status: "browser",
    searchTerms: ["Unsplash"],
  },
  {
    id: "pexels",
    nameKey: "site_pexels",
    region: "overseas",
    category: "creative",
    website: "https://www.pexels.com/",
    media: [],
    status: "browser",
    searchTerms: ["Pexels"],
  },
  {
    id: "pixabay",
    nameKey: "site_pixabay",
    region: "overseas",
    category: "creative",
    website: "https://pixabay.com/",
    media: [],
    status: "browser",
    searchTerms: ["Pixabay"],
  },
  {
    id: "giphy",
    nameKey: "site_giphy",
    region: "overseas",
    category: "creative",
    website: "https://giphy.com/",
    media: [],
    status: "browser",
    searchTerms: ["GIPHY"],
  },
  {
    id: "mixkit",
    nameKey: "site_mixkit",
    region: "overseas",
    category: "creative",
    website: "https://mixkit.co/",
    media: [],
    status: "browser",
    searchTerms: ["Mixkit"],
  },
  {
    id: "freepik",
    nameKey: "site_freepik",
    region: "overseas",
    category: "creative",
    website: "https://www.freepik.com/",
    media: [],
    status: "browser",
    searchTerms: ["Freepik"],
  },
  {
    id: "suno",
    nameKey: "site_suno",
    region: "overseas",
    category: "creative",
    website: "https://suno.com/",
    media: [],
    status: "browser",
    searchTerms: ["Suno"],
  },
];
export const defaultShortcuts = [
  "bilibili",
  "douyin",
  "xiaohongshu",
  "kuaishou",
  "weibo",
  "zhihu",
  "qqvideo",
  "youku",
  "iqiyi",
  "netease",
  "youtube",
  "x",
  "instagram",
  "tiktok",
  "vimeo",
  "twitch",
  "pinterest",
  "pixiv",
  "reddit",
  "soundcloud",
  "acfun",
  "qqmusic",
  "douyu",
  "huaban",
  "facebook",
  "niconico",
  "behance",
  "unsplash",
];

const hostIndex = new Map<string, SupportedPlatform>();
for (const site of PLATFORM_CATALOG) {
  hostIndex.set(new URL(site.website).hostname.replace(/^www\./, ""), site);
  for (const alias of site.aliases ?? []) hostIndex.set(alias, site);
}
export function platformForHost(host: string): SupportedPlatform | undefined {
  let domain = host;
  while (domain.includes(".")) {
    const found = hostIndex.get(domain);
    if (found) return found;
    domain = domain.slice(domain.indexOf(".") + 1);
  }
  return undefined;
}

export function platformDetailKeys(platform: SupportedPlatform) {
  return {
    evidence:
      platform.status === "engine" || platform.status === "browser"
        ? "pEngineEvidence"
        : `pEvidence_${platform.id}`,
    limit:
      platform.status === "engine" || platform.status === "browser"
        ? "pEngineLimit"
        : `pLimit_${platform.id}`,
  };
}

// Navigation accepts catalog IDs, never arbitrary URLs from query parameters.
export function findPlatform(id: string | null): SupportedPlatform | undefined {
  return PLATFORM_CATALOG.find((platform) => platform.id === id);
}

export interface PlatformFilters {
  region: "all" | PlatformRegion;
  media: "all" | PlatformMedia;
  status: "all" | PlatformStatus;
  query: string;
}

// Treat pasted links only as local search terms. Navigation still uses
// the reviewed website for each platform, never the pasted URL.
export function platformSearch(query: string) {
  const text = query.trim().toLowerCase();
  if (!text.includes(".")) return { text };
  try {
    const url = new URL(/^https?:\/\//.test(text) ? text : "https://" + text);
    if (url.username || url.password || !url.hostname.includes("."))
      return { text };
    const host = url.hostname.replace(/^www\./, "");
    const id = platformForHost(host)?.id;
    return { text, host, id };
  } catch {
    return { text };
  }
}

export function filterPlatforms(
  catalog: SupportedPlatform[],
  filters: PlatformFilters,
): SupportedPlatform[] {
  const { text: query, id } = platformSearch(filters.query);
  const exact =
    id ??
    catalog.find(
      (item) =>
        item.id === query ||
        item.searchTerms.some((term) => term.toLowerCase() === query),
    )?.id;
  return catalog.filter((platform) => {
    if (filters.region !== "all" && platform.region !== filters.region)
      return false;
    if (filters.media !== "all" && !platform.media.includes(filters.media))
      return false;
    if (filters.status !== "all" && platform.status !== filters.status)
      return false;
    if (exact) return platform.id === exact;
    return (
      !query ||
      platform.id.toLowerCase().includes(query) ||
      new URL(platform.website).hostname
        .replace(/^www\./, "")
        .includes(query) ||
      platform.searchTerms.some((term) => term.toLowerCase().includes(query))
    );
  });
}
