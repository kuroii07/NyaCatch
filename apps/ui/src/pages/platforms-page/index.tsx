import { useMemo, useEffect, useRef, useState } from "react";
import { App, Dropdown } from "antd";
import {
  AudioLines,
  Compass,
  Copy,
  ExternalLink,
  Film,
  Frame,
  Globe2,
  Image,
  Link2,
  Search,
  Star,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { usePlatform } from "@/hooks/use-platform";
import { useFavorites } from "@/hooks/use-favorites";
import { SlidingIndicator } from "@/components/sliding-indicator";
import { useAppStore } from "@/store/app";
import { isWeb, getFavIcon } from "@/utils";
import { extractShareLinks } from "@/utils/share-links";
import {
  PLATFORM_CATALOG,
  filterPlatforms,
  platformSearch,
  type SupportedPlatform,
  type PlatformFilters,
} from "./platforms";
import { CategoryTabs, type CategoryFilter } from "./category-tabs";
import generated from "./engine-catalog.generated.json";
import { groupWebsites } from "./engine-model";
import { EngineCatalog } from "./engine-catalog";
import { PlatformParserDialog } from "./parser-dialog";
import { siteIcons } from "../source-extract/site-icons";
import "./platforms.css";

const media = {
  video: [Film, "pVideo"],
  audio: [AudioLines, "pAudio"],
  image: [Image, "pImage"],
  cover: [Frame, "pCover"],
} as const;
// Keep the less frequent destinations searchable even in the featured view.
const extended = new Set([
  "sohu",
  "vk",
  "tumblr",
  "audiomack",
  "steamcommunity",
  "mixcloud",
  "archive",
]);
export default function PlatformsPage() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const { shell, app } = usePlatform();
  const {
    data: favorites,
    addFavorite,
    removeFavorite,
    isLoading,
    error,
  } = useFavorites();
  const independent = useAppStore((s) => s.openInNewWindow);
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const all = params.get("view") === "all";
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<PlatformFilters["region"]>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [busy, setBusy] = useState("");
  const [parser, setParser] = useState<{ text: string; id?: string }>();
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const prefill = location.state?.prefill;
    if (typeof prefill === "string") {
      setParser({ text: prefill });
      navigate(location.pathname + location.search, {
        replace: true,
        state: null,
      });
    }
  }, [location, navigate]);
  useEffect(() => {
    const focus = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && !parser) {
        e.preventDefault();
        search.current?.focus();
        search.current?.select();
      }
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, [parser]);
  const links = extractShareLinks(query);
  const term = links[0] || query.trim();
  const match = platformSearch(term);
  const sites = filterPlatforms(PLATFORM_CATALOG, {
    media: "all",
    status: "all",
    query: term,
    region,
  }).filter(
    (site) =>
      (all || term || !extended.has(site.id)) &&
      (category === "all" || category === site.category),
  );
  const showDirectory = all && category === "all" && region === "all";
  const groups = useMemo(
    () => (showDirectory ? groupWebsites(generated.extractors, term) : null),
    [term, showDirectory],
  );
  const filtered = !!term || region !== "all" || category !== "all";
  function reset() {
    setRegion("all");
    setCategory("all");
    setQuery("");
    search.current?.focus();
  }
  function parse(id?: string) {
    const text = links.length
      ? query
      : match.host && term.includes("/")
        ? "https://" + term
        : "";
    setParser({ text, id: links.length > 1 ? undefined : (match.id ?? id) });
  }
  async function action(site: SupportedPlatform, key: string) {
    if (busy) return;
    setBusy(site.id);
    try {
      if (key === "parse") {
        parse(site.id);
        return;
      }
      if (key === "copy") {
        await navigator.clipboard.writeText(site.website);
        message.success(t("sCopied"));
        return;
      }
      if (key === "star") {
        const saved = favorites.find((f) => f.url === site.website);
        if (saved) await removeFavorite(saved.id);
        else
          await addFavorite({
            url: site.website,
            title: t(site.nameKey),
            icon: getFavIcon(site.website),
          });
        return;
      }
      if (key === "external" || isWeb) await shell.open(site.website);
      else if (independent) await app.showBrowserWindow(site.id);
      else navigate("/source?platform=" + site.id);
    } catch (err) {
      message.error(err instanceof Error ? err.message : t("pOpenFailed"));
    } finally {
      setBusy("");
    }
  }
  function card(site: SupportedPlatform) {
    const name = t(site.nameKey),
      saved = favorites.some((item) => item.url === site.website);
    const label = t(saved ? "cancelFavorite" : "favorite");
    const host = new URL(site.website).hostname.replace(/^www\./, "");
    return (
      <Dropdown
        key={site.id}
        trigger={["contextMenu"]}
        menu={{
          items: [
            { key: "copy", label: t("dirCopy"), icon: <Copy size={15} /> },
            { key: "parse", label: t("pGoParser"), icon: <Link2 size={15} /> },
            {
              key: "star",
              label,
              disabled: isLoading || !!error,
              icon: <Star size={15} />,
            },
          ],
          onClick: ({ key }) => void action(site, key),
        }}
      >
        <article
          className="p-card"
          data-testid={"platform-" + site.id}
          aria-busy={busy === site.id}
        >
          <header>
            <span className="p-platform-mark">
              <img src={siteIcons[site.id]} alt="" draggable={false} />
            </span>
            <div className="p-title">
              <h3 title={name}>{name}</h3>
              <span title={host}>{host}</span>
            </div>
            <button
              type="button"
              disabled={isLoading || !!error || busy === site.id}
              className="p-star"
              title={label}
              aria-label={label + " · " + name}
              aria-pressed={saved}
              onClick={() => void action(site, "star")}
            >
              <Star size={18} fill={saved ? "var(--wb-accent)" : "none"} />
            </button>
          </header>
          <div className="p-capabilities">
            {site.media.map((kind) => {
              const [Icon, key] = media[kind];
              return (
                <span key={kind}>
                  <Icon size={14} aria-hidden />
                  {t(key)}
                </span>
              );
            })}
            {!site.media.length && (
              <span>
                <Compass size={14} />
                {t("dirBrowse")}
              </span>
            )}
          </div>
          <footer>
            <button
              type="button"
              data-testid={"platform-website-" + site.id}
              className={isWeb ? "p-open" : "p-external"}
              aria-label={t("pOpenBrowser") + " · " + name}
              title={t("pBrowserHint")}
              onClick={() => void action(site, "external")}
            >
              <ExternalLink size={15} />
              <span>{t("pOpenBrowser")}</span>
            </button>
            <button
              type="button"
              className="p-parse"
              aria-label={t("pGoParser") + " · " + name}
              data-testid={"platform-parse-" + site.id}
              title={t("pGoParser")}
              onClick={() => parse(site.id)}
            >
              <Link2 size={16} />
            </button>
            {!isWeb && (
              <button
                type="button"
                className="p-open"
                data-testid={"platform-material-" + site.id}
                title={t("pMaterialHint")}
                aria-label={t("pOpenMaterial") + " · " + name}
                onClick={() => void action(site, "open")}
              >
                <Globe2 size={15} />
                <span>{t("pOpenMaterial")}</span>
              </button>
            )}
          </footer>
        </article>
      </Dropdown>
    );
  }
  return (
    <div className="wb-page p-page" data-testid="platforms-page">
      <div className="p-top">
        <header className="wb-page-heading">
          <div>
            <h1>{t("pTitle")}</h1>
          </div>
        </header>
        <form
          className="p-search-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (links.length || match.host) parse();
          }}
        >
          <label className="p-search">
            <Search size={18} />
            <input
              ref={search}
              type="search"
              data-testid="platform-search"
              aria-label={t("pSearch")}
              placeholder={t("pSearch")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button
            className="wb-primary"
            type="button"
            onClick={() => parse()}
            data-testid="platform-catalog-parse"
          >
            <Link2 size={16} />
            {t("pGoParser")}
          </button>
        </form>
      </div>
      <div className="p-bar">
        <nav className="p-view-tabs nc-sliding-tabs" aria-label={t("pTitle")}>
          <SlidingIndicator activeKey={all} />
          <button
            type="button"
            data-testid="platform-tab-evidence"
            aria-pressed={!all}
            onClick={() => setParams({})}
          >
            {t("dirCommon")}
          </button>
          <button
            type="button"
            data-testid="platform-tab-all"
            aria-pressed={all}
            onClick={() => setParams({ view: "all" })}
          >
            {t("dirAll")}
          </button>
        </nav>
        <span role="status" data-testid="platform-count">
          {t("pResults", { count: sites.length + (groups?.sites.length ?? 0) })}
        </span>
      </div>
      <div className="p-filters">
        <CategoryTabs value={category} onChange={setCategory} />
        <div>
          {filtered && (
            <button
              type="button"
              title={t("pReset")}
              aria-label={t("pReset")}
              onClick={reset}
            >
              <X size={16} />
            </button>
          )}
          <select
            aria-label={t("pRegion")}
            value={region}
            onChange={(e) =>
              setRegion(e.target.value as PlatformFilters["region"])
            }
          >
            <option value="all">{t("dirRegion")}</option>
            <option value="domestic">{t("pDomestic")}</option>
            <option value="overseas">{t("pOverseas")}</option>
          </select>
        </div>
      </div>
      <section data-testid="platform-evidence">
        {sites.length > 0 ? (
          <div
            className="p-grid site-results"
            key={String(all) + category + region}
          >
            {sites.map(card)}
          </div>
        ) : (
          !showDirectory && (
            <div className="p-empty">
              <Search size={24} />
              {t("pEmpty")}
              <button type="button" className="wb-secondary" onClick={reset}>
                {t("pReset")}
              </button>
            </div>
          )
        )}
      </section>
      {groups && <EngineCatalog key={term} groups={groups} onReset={reset} />}
      <PlatformParserDialog
        open={!!parser}
        initialText={parser?.text}
        target={
          parser?.id ? { kind: "common", id: parser.id } : { kind: "catalog" }
        }
        onClose={() => setParser(undefined)}
      />
    </div>
  );
}
