import { useState } from "react";
import { App, Dropdown } from "antd";
import { useTranslation } from "react-i18next";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe2,
  Search,
} from "lucide-react";
import { usePlatform } from "@/hooks/use-platform";
import { extractorWebsites } from "./engine-websites";
import { type groupWebsites, paginateEngineCatalog } from "./engine-model";

export function EngineCatalog({
  groups,
  onReset,
}: {
  groups: ReturnType<typeof groupWebsites>;
  onReset: () => void;
}) {
  const { t } = useTranslation();
  const { shell } = usePlatform();
  const { message } = App.useApp();
  const [page, setPage] = useState(1);
  const { sites, other } = groups;
  const visible = paginateEngineCatalog(sites, page);
  async function open(url: string) {
    try {
      await shell.open(url);
    } catch {
      message.error(t("pOpenFailed"));
    }
  }
  return (
    <section data-testid="engine-catalog">
      {sites.length > 0 && (
        <>
          <div className="p-bar">
            <h2 data-testid="engine-total" data-total={groups.ruleCount}>
              {t("dirMore")} · {sites.length}
            </h2>
            {visible.pages > 1 && (
              <nav className="p-pagination">
                <button
                  type="button"
                  data-testid="engine-previous"
                  aria-label={t("pcPrevious")}
                  disabled={visible.current === 1}
                  onClick={() => setPage(page - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                {t("pcPage", {
                  current: visible.current,
                  pages: visible.pages,
                })}
                <button
                  type="button"
                  data-testid="engine-next"
                  aria-label={t("pcNext")}
                  disabled={visible.current === visible.pages}
                  onClick={() => setPage(page + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>
          <div className="p-engine-list">
            {visible.entries.map(([host, url]) => (
              <button
                className="p-engine-row"
                type="button"
                key={host}
                title={url}
                onClick={() => void open(url)}
              >
                <Globe2 size={15} />
                <span>{host}</span>
                <ExternalLink size={14} />
              </button>
            ))}
          </div>
        </>
      )}
      {other.length > 0 && (
        <details className="p-other">
          <summary>
            {t("dirAdvanced")} · {other.length}
          </summary>
          <div className="p-engine-list">
            {other.map((id) => {
              const choices = extractorWebsites(id);
              return choices.length ? (
                <Dropdown
                  key={id}
                  trigger={["click"]}
                  menu={{
                    items: choices.map((url) => ({
                      key: url,
                      label: new URL(url).hostname,
                    })),
                    onClick: ({ key }) => {
                      if (choices.includes(key)) void open(key);
                    },
                  }}
                >
                  <button
                    className="p-engine-row"
                    title={t("pcWebsiteChoose")}
                    type="button"
                  >
                    <span>{id}</span>
                    <ExternalLink size={14} />
                  </button>
                </Dropdown>
              ) : (
                <span key={id} className="p-engine-row">
                  {id === "generic" ? t("pcGeneric") : id}
                </span>
              );
            })}
          </div>
        </details>
      )}
      {!sites.length && !other.length && (
        <div className="p-empty p-no-more">
          <Search size={24} />
          {t("pEmpty")}
          <button className="wb-secondary" type="button" onClick={onReset}>
            {t("pReset")}
          </button>
        </div>
      )}
    </section>
  );
}
