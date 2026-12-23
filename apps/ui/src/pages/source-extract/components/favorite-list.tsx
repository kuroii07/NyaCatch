import { useNavigate } from "react-router-dom";
import { renameFavorite } from "@/api/favorite";
import {
  CategoryTabs,
  type CategoryFilter,
} from "../../platforms-page/category-tabs";
import { defaultShortcuts } from "../../platforms-page/platforms";
import { useMemoizedFn, useLocalStorageState } from "ahooks";
import { App, Form, Input, Modal, Spin } from "antd";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ADD_FAVORITE, OPEN_FAVORITE } from "@/const";
import { getFavIcon, tdApp } from "@/utils";
import { FavItem } from "./fav-item";
import { useFavorites } from "@/hooks/use-favorites";
import { usePlatform } from "@/hooks/use-platform";
import { useBrowserActions } from "@/hooks/use-browser-actions";
import { getPageTitle } from "@/api/util";
import {
  Plus,
  Check,
  Pencil,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  RotateCcw,
  Compass,
  Star,
  SlidersHorizontal,
} from "lucide-react";
import { sitePresets, type SitePreset, presetForURL } from "../site-presets";
import { siteIcons } from "../site-icons";

export function FavoriteList({ page }: { page: boolean }) {
  const {
    data: favoriteList,
    isLoading,
    error,
    addFavorite,
    removeFavorite,
    mutate,
  } = useFavorites();
  const { contextMenu, browser } = usePlatform();
  const { loadUrl } = useBrowserActions();
  const { t } = useTranslation();
  const { message } = App.useApp();
  const [favoriteAddForm] = Form.useForm<Favorite>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const onClickLoadItem = useMemoizedFn((item: Favorite) => {
    loadUrl(item.url);
    tdApp.onEvent(OPEN_FAVORITE);
  });

  const handleRemoveFavorite = useMemoizedFn(async (id: number) => {
    try {
      await removeFavorite(id);
    } catch (reason) {
      message.error(reason instanceof Error ? reason.message : String(reason));
    }
  });

  const showModal = useMemoizedFn(() => {
    setIsModalOpen(true);
    tdApp.onEvent(ADD_FAVORITE);
  });

  const handleOk = useMemoizedFn(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const values = await favoriteAddForm.validateFields();
      const icon = getFavIcon(values.url);
      await addFavorite({
        url: values.url,
        title: values.title,
        icon,
      });
      setCollapsed(false);
      favoriteAddForm.resetFields();

      setIsModalOpen(false);
    } catch (err: unknown) {
      if (!(err && typeof err === "object" && "errorFields" in err))
        message.error((err as Error).message || t("addFavoriteFailed"));
    } finally {
      setSaving(false);
    }
  });

  const handleCancel = useMemoizedFn(() => {
    setIsModalOpen(false);
  });

  // Auto-fill the title from the page's <title> tag when the user leaves
  // the URL field, unless they already typed a title themselves.
  const handleUrlBlur = useMemoizedFn(async () => {
    const url: string = favoriteAddForm.getFieldValue("url");
    if (!url || !/^https?:\/\/.+/.test(url)) return;
    if (favoriteAddForm.getFieldValue("title")) return;
    try {
      const { data: title } = await getPageTitle(url);
      // Re-check: the user may have typed something while we were fetching.
      if (
        favoriteAddForm.getFieldValue("url") === url &&
        !favoriteAddForm.getFieldValue("title") &&
        title
      ) {
        favoriteAddForm.setFieldValue("title", title);
      }
    } catch {
      // Best-effort: leave title blank if fetch fails; server falls back to URL.
    }
  });

  const handleContextMenu = useMemoizedFn(async (item: Favorite) => {
    const action = await contextMenu.show([
      { key: "open", label: t("open") },
      { key: "rename", label: t("dirRename") },
      { key: "separator", label: "", type: "separator" },
      { key: "delete", label: t("delete") },
    ]);
    if (action === "open") {
      loadUrl(item.url);
    } else if (action === "rename") {
      editName(item);
    } else if (action === "delete") {
      await handleRemoveFavorite(item.id);
    }
  });

  const navigate = useNavigate();
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [editing, setEditing] = useState(false);
  const [custom, setCustom] = useState(false);
  const [collapsed, setCollapsed] = useLocalStorageState<boolean>(
    "nyacatch-favorites-collapsed",
    { defaultValue: false, listenStorageChange: true },
  );
  const [order, setOrder] = useLocalStorageState<number[]>(
    "nyacatch-favorite-order",
    { defaultValue: [], listenStorageChange: true },
  );
  const [pinned, setPinned] = useLocalStorageState<string[]>(
    "nyacatch-site-shortcuts",
    { defaultValue: defaultShortcuts, listenStorageChange: true },
  );
  const [rename, setRename] = useState<Favorite>();
  const [draft, setDraft] = useState("");
  const [dragging, setDragging] = useState<number>();
  const [over, setOver] = useState<number>();
  const rank = new Map(
    (Array.isArray(order) ? order : []).map((id, index) => [id, index]),
  );
  const sorted = [...favoriteList].sort(
    (a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity),
  );
  const visible = Array.isArray(pinned) ? pinned : defaultShortcuts;
  const shortcuts = custom
    ? sitePresets
    : visible.flatMap((id) => sitePresets.filter((site) => site.id === id));
  function move(id: number, to: number) {
    const ids = sorted.map((item) => item.id);
    const from = ids.indexOf(id);
    if (from < 0 || from === to || to < 0 || to >= ids.length) return;
    ids.splice(from, 1);
    ids.splice(to, 0, id);
    setOrder(ids);
  }
  function editName(item: Favorite) {
    setRename(item);
    setDraft(item.title);
  }
  async function saveName() {
    if (!rename || !draft.trim() || saving) return;
    setSaving(true);
    try {
      await renameFavorite(rename.id, draft.trim());
      await mutate();
      setRename(undefined);
    } catch (reason) {
      message.error(
        reason instanceof Error ? reason.message : t("sSaveFailed"),
      );
    } finally {
      setSaving(false);
    }
  }
  async function presetMenu(site: SitePreset) {
    const saved = favoriteList.find((f) => f.url === site.url);
    const action = await contextMenu.show([
      { key: "open", label: t("open") },
      { key: "star", label: t(saved ? "cancelFavorite" : "addFavorite") },
    ]);
    if (action === "open") loadUrl(site.url);
    if (action !== "star") return;
    if (saved) {
      await handleRemoveFavorite(saved.id);
      return;
    }
    try {
      await addFavorite({
        url: site.url,
        title: t(site.nameKey),
        icon: getFavIcon(site.url),
      });
      setCollapsed(false);
    } catch (e) {
      message.error(e instanceof Error ? e.message : t("addFavoriteFailed"));
    }
  }
  function toggle(id: string) {
    setPinned(
      visible.includes(id)
        ? visible.filter((key) => key !== id)
        : [...visible, id],
    );
  }
  return (
    <div className="se-home" data-testid="source-home">
      <section
        className="se-site-section se-saved"
        aria-labelledby="source-personal-favorites"
      >
        <div className="se-section-heading">
          <h2 id="source-personal-favorites">
            <Star size={16} />
            {t("seFavorites")}
            {!!favoriteList.length && (
              <>
                <small>{favoriteList.length}</small>
                <button
                  type="button"
                  aria-expanded={!collapsed}
                  aria-label={t(collapsed ? "dirShow" : "dirHide")}
                  onClick={() => setCollapsed(!collapsed)}
                >
                  {collapsed ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronUp size={16} />
                  )}
                </button>
              </>
            )}
          </h2>
          <div className="se-options">
            {!!favoriteList.length && (
              <button
                type="button"
                aria-pressed={editing}
                onClick={() => {
                  setEditing(!editing);
                  setCollapsed(false);
                }}
              >
                {editing ? <Check size={15} /> : <Pencil size={15} />}
                {t(editing ? "dirDone" : "dirManage")}
              </button>
            )}
            <button type="button" className="wb-secondary" onClick={showModal}>
              <Plus size={16} />
              {t("addFavorite")}
            </button>
          </div>
        </div>
        {isLoading && <Spin size="small" />}
        {error && (
          <p className="se-favorite-error" role="alert">
            {t("loadFailed")}
          </p>
        )}
        {!collapsed && !!favoriteList.length && (
          <>
            {editing && <p className="se-hint">{t("dirDrag")}</p>}
            <div className="se-favorites">
              {sorted.map((item, index) => {
                const known = presetForURL(item.url);
                return (
                  <div
                    className="se-sort"
                    key={item.id}
                    draggable
                    data-drop={over === index && item.id !== dragging}
                    data-drag={dragging === item.id}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData(
                        "application/x-nyacatch-favorite",
                        String(item.id),
                      );
                      setDragging(item.id);
                    }}
                    onDragOver={(e) => {
                      if (dragging !== undefined) {
                        e.preventDefault();
                        setOver(index);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragging !== undefined) move(dragging, index);
                      setOver(undefined);
                      setDragging(undefined);
                    }}
                    onDragEnd={() => {
                      setDragging(undefined);
                      setOver(undefined);
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.altKey &&
                        (e.key === "ArrowLeft" || e.key === "ArrowRight")
                      ) {
                        e.preventDefault();
                        e.stopPropagation();
                        move(item.id, index + (e.key === "ArrowLeft" ? -1 : 1));
                      }
                    }}
                  >
                    <FavItem
                      title={item.title}
                      src={
                        (known && siteIcons[known.id]) ||
                        item.icon ||
                        getFavIcon(item.url)
                      }
                      onContextMenu={() => handleContextMenu(item)}
                      onClick={() =>
                        editing ? editName(item) : onClickLoadItem(item)
                      }
                      onClose={() => handleRemoveFavorite(item.id)}
                    />
                    {editing && (
                      <button
                        className="se-pencil"
                        type="button"
                        title={t("dirRename")}
                        aria-label={t("dirRename") + " · " + item.title}
                        onClick={() => editName(item)}
                      >
                        <Pencil size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                className="se-add-tile"
                title={t("addFavorite")}
                aria-label={t("addFavorite")}
                onClick={showModal}
              >
                <Plus size={21} />
              </button>
            </div>
          </>
        )}
      </section>
      <section className="se-site-section">
        <div className="se-section-heading">
          <h2>
            <Compass size={17} />
            {t("dirPopular")}
          </h2>
          <div className="se-options">
            {custom && (
              <button type="button" onClick={() => setPinned(defaultShortcuts)}>
                <RotateCcw size={15} />
                {t("dirReset")}
              </button>
            )}
            <button
              type="button"
              aria-pressed={custom}
              data-testid="source-customize"
              onClick={() => {
                setCustom(!custom);
                setCategory("all");
              }}
            >
              {custom ? <Check size={15} /> : <SlidersHorizontal size={15} />}
              {t(custom ? "dirDone" : "dirCustom")}
            </button>
            <button
              type="button"
              onClick={() =>
                page ? browser.directory() : navigate("/platforms?view=all")
              }
            >
              {t("dirAll")}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
        <CategoryTabs includeRegions value={category} onChange={setCategory} />
        <div className="site-results" key={category}>
          {(["domestic", "overseas"] as const).map((region) => {
            const list = shortcuts.filter(
              (site) =>
                site.region === region &&
                (category === "all" ||
                  category === site.region ||
                  category === site.category),
            );
            return list.length ? (
              <section key={region} className="se-region">
                <h3>
                  {t(
                    region === "domestic"
                      ? "seDomesticSites"
                      : "seInternationalSites",
                  )}
                </h3>
                <div
                  className="se-favorites se-presets"
                  data-testid={
                    "source-sites-" +
                    (region === "domestic" ? region : "international")
                  }
                >
                  {list.map((site) => (
                    <FavItem
                      key={site.id}
                      siteId={site.id}
                      preset
                      title={t(site.nameKey)}
                      src={siteIcons[site.id]}
                      selected={custom ? visible.includes(site.id) : undefined}
                      onContextMenu={() => presetMenu(site)}
                      onClick={() =>
                        custom ? toggle(site.id) : loadUrl(site.url)
                      }
                    />
                  ))}
                </div>
              </section>
            ) : null;
          })}
          {!shortcuts.some(
            (site) =>
              category === "all" ||
              category === site.region ||
              category === site.category,
          ) && (
            <div className="se-empty">
              {t("pEmpty")}
              <button
                type="button"
                className="wb-secondary"
                onClick={() => {
                  setCustom(true);
                  setCategory("all");
                }}
              >
                {t("dirCustom")}
              </button>
            </div>
          )}
        </div>
      </section>
      <Modal
        title={t("dirRename")}
        open={!!rename}
        onCancel={() => setRename(undefined)}
        onOk={saveName}
        confirmLoading={saving}
        okButtonProps={{ disabled: !draft.trim() }}
        okText={t("confirm")}
        cancelText={t("cancel")}
      >
        <Input
          aria-label={t("siteName")}
          value={draft}
          maxLength={256}
          onChange={(e) => setDraft(e.target.value)}
          onPressEnter={saveName}
        />
      </Modal>
      <Modal
        open={isModalOpen}
        onOk={handleOk}
        onCancel={handleCancel}
        title={t("addShortcut")}
        width={500}
        destroyOnHidden
        confirmLoading={saving}
        okText={t("confirm")}
        cancelText={t("cancel")}
      >
        <div className="flex min-h-36 flex-col justify-center">
          <Form<Favorite> form={favoriteAddForm} autoFocus>
            <Form.Item
              name="url"
              label={t("siteUrl")}
              rules={[
                {
                  required: true,
                  message: t("pleaseEnterSiteUrl"),
                },
                {
                  pattern: /^https?:\/\/.+/,
                  message: t("pleaseEnterCorrectUrl"),
                },
              ]}
            >
              <Input
                placeholder={t("pleaseEnterSiteUrl")}
                onBlur={handleUrlBlur}
              />
            </Form.Item>
            <Form.Item name="title" label={t("siteName")}>
              <Input placeholder={t("pleaseEnterSiteName")} />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </div>
  );
}
