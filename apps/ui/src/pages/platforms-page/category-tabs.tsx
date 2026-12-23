import { useTranslation } from "react-i18next";
import { SlidingIndicator } from "@/components/sliding-indicator";
import {
  categories,
  type PlatformRegion,
  type SiteCategory,
} from "./platforms";
import "./category-tabs.css";

export type CategoryFilter = "all" | SiteCategory | PlatformRegion;
export function CategoryTabs({
  value,
  onChange,
  includeRegions = false,
}: {
  value: CategoryFilter;
  includeRegions?: boolean;
  onChange: (key: CategoryFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t("dirCategory")}
      className="site-categories nc-sliding-tabs"
    >
      <SlidingIndicator activeKey={value} />
      {(
        [
          "all",
          ...(includeRegions ? (["domestic", "overseas"] as const) : []),
          ...categories,
        ] as const
      ).map((key) => (
        <button
          type="button"
          key={key}
          data-testid={"category-" + key}
          aria-pressed={key === value}
          onClick={() => onChange(key)}
        >
          {t(
            key === "all"
              ? "pAll"
              : key === "domestic"
                ? "pDomestic"
                : key === "overseas"
                  ? "pOverseas"
                  : "dir_" + key,
          )}
        </button>
      ))}
    </div>
  );
}
