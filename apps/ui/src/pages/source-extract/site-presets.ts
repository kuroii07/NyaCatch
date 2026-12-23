import { PLATFORM_CATALOG, platformForHost } from "../platforms-page/platforms";
import { platformTranslations } from "../../i18n/platforms";

export const sitePresets = PLATFORM_CATALOG.map((site) => ({
  id: site.id,
  region: site.region,
  category: site.category,
  nameKey: site.nameKey,
  url: site.website,
}));
export type SitePreset = (typeof sitePresets)[number];
export function presetName(site: { nameKey: string }, language: string) {
  const labels: Record<string, string> =
    platformTranslations[language as keyof typeof platformTranslations] ??
    platformTranslations.en;
  return labels[site.nameKey];
}

export function presetForURL(value: string) {
  try {
    const url = new URL(value);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return undefined;
    const match = platformForHost(url.hostname);
    return match && sitePresets.find((site) => site.id === match.id);
  } catch {
    return undefined;
  }
}
