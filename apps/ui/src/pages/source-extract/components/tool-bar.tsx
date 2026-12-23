import { EyeInvisibleOutlined } from "@ant-design/icons";
import { useMemoizedFn } from "ahooks";
import { App, Input, type InputRef } from "antd";
import { Tooltip } from "@/components/tooltip";
import {
  type KeyboardEvent,
  useRef,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import {
  BackIcon,
  CloseIcon,
  FavFillIcon,
  FavIcon,
  HomeIcon,
  PCIcon,
  PhoneIcon,
  RefreshIcon,
  SendIcon,
  ShareIcon,
} from "@/assets/svg";
import { IconButton } from "@/components/icon-button";
import {
  appStoreSelector,
  setAppStoreSelector,
  useAppStore,
} from "@/store/app";
import {
  BrowserStatus,
  browserNavSelector,
  PageMode,
  setBrowserSelector,
  useBrowserStore,
} from "@/store/browser";
import { themeSelector, useSessionStore } from "@/store/session";
import { cn, getFavIcon } from "@/utils";
import { useBrowserActions } from "@/hooks/use-browser-actions";
import { useFavorites } from "@/hooks/use-favorites";
import { usePlatform } from "@/hooks/use-platform";
import { useNavigate } from "react-router-dom";
import {
  filterPlatforms,
  PLATFORM_CATALOG,
  platformSearch,
} from "../../platforms-page/platforms";
import { siteIcons } from "../site-icons";
import { extractShareLinks, validMediaLink } from "@/utils/share-links";
import { PanelRightOpen, ArrowRight, Link2, Search } from "lucide-react";
import { BrowserAudioControl } from "./browser-audio-control";
import { groupCapturedSources } from "../source-model";

interface Props {
  page: boolean;
  focusUrl?: boolean;
  captureOpen: boolean;
  onCaptureToggle: () => void;
}

export function ToolBar({
  page,
  focusUrl = false,
  captureOpen,
  onCaptureToggle,
}: Props) {
  const { data: favoriteList, addFavorite, removeFavorite } = useFavorites();
  const { browser, app, on, off } = usePlatform();
  const { loadUrl, goHome } = useBrowserActions();
  const { theme } = useSessionStore(useShallow(themeSelector));
  const store = useBrowserStore(useShallow(browserNavSelector));
  const { setBrowserStore } = useBrowserStore(useShallow(setBrowserSelector));
  const appStore = useAppStore(useShallow(appStoreSelector));
  const { setAppStore } = useAppStore(useShallow(setAppStoreSelector));
  const { t } = useTranslation();
  const captured = useBrowserStore((state) => state.sources);
  const resourceCount = useMemo(
    () => groupCapturedSources(captured).groups.length,
    [captured],
  );

  const { message } = App.useApp();
  const navigate = useNavigate();
  const input = useRef<InputRef>(null);
  const [focused, setFocused] = useState(false);
  const [selected, setSelected] = useState(0);
  const canForward = useBrowserStore((s) => s.canForward);
  const [address, setAddress] = useState(store.url);
  useEffect(() => setAddress(store.url), [store.url]);
  const atHome = store.mode !== PageMode.Browser;
  const disabled = atHome || store.status !== BrowserStatus.Loaded;

  const value = address.trim();
  const links = extractShareLinks(value);
  const link =
    links[0] ?? (platformSearch(value).host ? "https://" + value : "");
  const valid = validMediaLink(link);
  const suggestions =
    value && !link
      ? filterPlatforms(PLATFORM_CATALOG, {
          query: value,
          region: "all",
          media: "all",
          status: "all",
        }).slice(0, 4)
      : [];
  const visit = useMemoizedFn((url?: string) => {
    if (!value) return;
    const target = url || (valid ? link : suggestions[selected]?.website);
    if (!target && (link || /^\w+:/.test(value))) {
      message.warning(t("wbInvalidURL"));
      return;
    }
    setFocused(false);
    input.current?.blur();
    loadUrl(
      target || "https://www.baidu.com/s?word=" + encodeURIComponent(value),
    );
  });
  function parse() {
    const prefill = links.length ? address : link;
    if (page)
      void browser
        .directory(prefill)
        .catch(() => message.error(t("pOpenFailed")));
    else navigate("/platforms", { state: { prefill } });
  }

  // Set default UA
  const onSetDefaultUA = useMemoizedFn(() => {
    const nextMode = !appStore.isMobile;
    browser.setUserAgent(nextMode);
    setAppStore({
      isMobile: nextMode,
    });
  });

  const curIsFavorite = useMemo(() => {
    return favoriteList.find((item) => item.url === store.url);
  }, [favoriteList, store.url]);

  const onInputKeyDown = useMemoizedFn(
    async (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        setAddress(store.url);
        setFocused(false);
        return;
      }
      if (
        !e.nativeEvent.isComposing &&
        suggestions.length &&
        (e.key === "ArrowDown" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        setSelected(
          (selected + (e.key === "ArrowDown" ? 1 : -1) + suggestions.length) %
            suggestions.length,
        );
        return;
      }
      if (!address.trim() || e.key !== "Enter" || e.nativeEvent.isComposing)
        return;
      visit();
    },
  );

  const onClickGoBack = useMemoizedFn(async () => {
    const back = await browser.back();
    if (!back) {
      setBrowserStore({ url: "", title: "", mode: PageMode.Default });
    }
  });

  const onClickEnter = useMemoizedFn(() => {
    if (!address.trim()) return;
    visit();
  });

  const onClickAddFavorite = useMemoizedFn(async () => {
    try {
      if (curIsFavorite) {
        await removeFavorite(curIsFavorite.id);
      } else {
        const icon = getFavIcon(store.url);
        await addFavorite({
          url: store.url,
          title: store.title || store.url,
          icon,
        });
      }
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("sSaveFailed"));
    }
  });

  const shortcut = useMemoizedFn((key: unknown) => {
    if (key === "address") {
      input.current?.focus({ cursor: "all" });
      return;
    }
    if (key === "favorite" && !disabled) void onClickAddFavorite();
    if (key === "back" && !atHome) void onClickGoBack();
    if (key === "forward" && !atHome && canForward) void browser.forward();
  });
  useEffect(() => {
    const listener = (_: unknown, key: unknown) => shortcut(key);
    function keydown(e: globalThis.KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.shiftKey ||
        document.querySelector(".ant-modal-wrap:not([style*='display: none'])")
      )
        return;
      const key = e.key.toLowerCase();
      const action =
        (e.ctrlKey || e.metaKey) && !e.altKey
          ? key === "l"
            ? "address"
            : key === "d"
              ? "favorite"
              : ""
          : e.altKey
            ? key === "arrowleft"
              ? "back"
              : key === "arrowright"
                ? "forward"
                : ""
            : "";
      if (action) {
        e.preventDefault();
        if (!e.repeat) shortcut(action);
      }
    }
    on("browser:shortcut", listener);
    window.addEventListener("keydown", keydown);
    return () => {
      off("browser:shortcut", listener);
      window.removeEventListener("keydown", keydown);
    };
  }, [on, off, shortcut]);
  const onCombineToHome = useMemoizedFn(() => {
    app.combineToHomePage({
      url: store.url,
      sourceList: [],
    });
  });

  const iconColor = theme === "dark" ? "white" : "black";

  return (
    <div
      data-loading={!atHome && store.status === BrowserStatus.Loading}
      className={cn("se-toolbar", { "se-toolbar-window": page })}
      role="group"
      aria-label={t("seAddress")}
    >
      <div className="se-navigation">
        <IconButton
          disabled={atHome}
          title={t("home")}
          onClick={goHome}
          icon={<HomeIcon fill={iconColor} />}
        />
        <IconButton
          disabled={atHome}
          title={t("back")}
          onClick={onClickGoBack}
          icon={<BackIcon fill={iconColor} />}
        />
        <IconButton
          disabled={atHome || !canForward}
          title={t("dirForward")}
          onClick={() => void browser.forward()}
          icon={<ArrowRight style={{ fill: "none" }} />}
        />
        {store.mode === PageMode.Browser &&
        store.status === BrowserStatus.Loading ? (
          <IconButton
            title={t("cancle")}
            onClick={goHome}
            icon={<CloseIcon fill={iconColor} />}
          />
        ) : (
          <IconButton
            disabled={atHome}
            title={t("refresh")}
            onClick={() => {
              setAddress(store.url);
              loadUrl(store.url);
            }}
            icon={<RefreshIcon fill={iconColor} />}
          />
        )}
      </div>
      <Input
        ref={input}
        key="url-input"
        className="se-address"
        aria-label={t("seAddress")}
        data-testid="source-url"
        autoFocus={focusUrl}
        value={address}
        onChange={(e) => {
          setAddress(e.target.value);
          setFocused(true);
          setSelected(0);
        }}
        onFocus={(e) => {
          e.target.select();
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onKeyDown={onInputKeyDown}
        placeholder={t("dirAddress")}
        prefix={
          appStore.privacy ? (
            <Tooltip placement="top" title={t("privacy")}>
              <EyeInvisibleOutlined />
            </Tooltip>
          ) : undefined
        }
      />
      <button
        type="button"
        className="wb-primary se-visit"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClickEnter}
        disabled={!address.trim()}
        data-testid="source-visit"
      >
        <SendIcon width={16} height={16} fill="currentColor" />
        {t("visit")}
      </button>
      {valid && (
        <button
          type="button"
          className="wb-secondary se-parse"
          data-testid="source-parse"
          aria-label={t("pGoParser")}
          title={t("pGoParser")}
          onClick={parse}
        >
          <Link2 size={16} />
          <span>{t("pGoParser")}</span>
        </button>
      )}
      <div className="se-tools">
        <BrowserAudioControl />
        {!atHome && (
          <button
            type="button"
            className={cn("wb-secondary se-capture-toggle", {
              "is-active": captureOpen,
            })}
            data-testid="source-capture-toggle"
            aria-label={t("seCaptured")}
            aria-expanded={captureOpen}
            aria-controls="source-capture-drawer"
            title={t("seResourceBadge", {
              groups: resourceCount,
              requests: captured.length,
            })}
            onClick={onCaptureToggle}
          >
            <PanelRightOpen size={16} aria-hidden="true" />
            <span>{t("seResources")}</span>
            <strong
              data-found={resourceCount > 0}
              data-testid="source-capture-badge"
              aria-live="polite"
            >
              {resourceCount}
            </strong>
          </button>
        )}
        <IconButton
          title={curIsFavorite ? t("cancelFavorite") : t("favorite")}
          onClick={onClickAddFavorite}
          disabled={disabled}
          icon={
            curIsFavorite ? (
              <FavFillIcon fill={iconColor} />
            ) : (
              <FavIcon
                fill={iconColor}
                stroke={theme === "dark" ? "#B4B4B4" : "#020817"}
              />
            )
          }
        />
        <Tooltip
          title={t(appStore.isMobile ? "seSwitchDesktop" : "seSwitchMobile")}
        >
          <button
            type="button"
            className="se-device wb-secondary"
            onClick={onSetDefaultUA}
            aria-label={t(
              appStore.isMobile ? "seSwitchDesktop" : "seSwitchMobile",
            )}
            data-testid="source-device"
          >
            {appStore.isMobile ? (
              <PhoneIcon width={16} height={16} fill="currentColor" />
            ) : (
              <PCIcon width={16} height={16} fill="currentColor" />
            )}
            <span>{t(appStore.isMobile ? "seMobile" : "seDesktop")}</span>
          </button>
        </Tooltip>
        {page && (
          <IconButton
            title={t("mergeToMainWindow")}
            onClick={onCombineToHome}
            icon={<ShareIcon className="rotate-180" fill={iconColor} />}
          />
        )}
      </div>
      {focused && value && !link && (
        <div className="se-suggest">
          {suggestions.map((site, index) => (
            <button
              type="button"
              key={site.id}
              aria-pressed={selected === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => visit(site.website)}
            >
              <img alt="" src={siteIcons[site.id]} />
              {t(site.nameKey)}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              visit("https://www.baidu.com/s?word=" + encodeURIComponent(value))
            }
          >
            <Search size={14} />
            {t("dirSearch")}
          </button>
        </div>
      )}
    </div>
  );
}
