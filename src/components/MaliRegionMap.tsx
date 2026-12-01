"use client";

import type { ReactNode } from "react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";
import {
  MALI_MAP_REGIONS,
  mapIdToFilterLabel,
  matchRegionToMapId,
  type MaliMapRegionId,
} from "@/lib/mali-map";

type Props = {
  compact?: boolean;
  selected?: string;
  onSelect?: (label: string) => void;
  /** En-tête mobile (titre + badge) — colonne gauche du layout 3 cols. */
  mobileHeader?: ReactNode;
};

const REGION_COLORS: Record<MaliMapRegionId, { fill: string; stroke: string }> = {
  kayes: { fill: "#3b82f6", stroke: "#1d4ed8" },
  koulikoro: { fill: "#22c55e", stroke: "#15803d" },
  sikasso: { fill: "#eab308", stroke: "#a16207" },
  segou: { fill: "#f97316", stroke: "#c2410c" },
  mopti: { fill: "#ec4899", stroke: "#be185d" },
  tombouctou: { fill: "#8b5cf6", stroke: "#6d28d9" },
  gao: { fill: "#06b6d4", stroke: "#0e7490" },
  kidal: { fill: "#a855f7", stroke: "#7e22ce" },
  bamako: { fill: "#ef4444", stroke: "#b91c1c" },
  menaka: { fill: "#14b8a6", stroke: "#0f766e" },
};

const LEGEND_ORDER: MaliMapRegionId[] = [
  "kayes",
  "koulikoro",
  "sikasso",
  "segou",
  "mopti",
  "tombouctou",
  "gao",
  "kidal",
  "menaka",
  "bamako",
];

/** Col. centre mobile : Kayes → Tombouctou (6). */
const LEGEND_LEFT = LEGEND_ORDER.slice(0, 6);
/** Col. droite mobile : Gao → Bamako. */
const LEGEND_RIGHT = LEGEND_ORDER.slice(6);

/** Régions admin sans polygone SVG dédié (découpage post-2016). */
const LEGEND_FILTER_ONLY: { label: string; color: string }[] = [
  { label: "Taoudénit", color: "#64748b" },
];

function LegendButton({
  label,
  color,
  active,
  compact,
  dense,
  onClick,
}: {
  label: string;
  color: string;
  active: boolean;
  compact?: boolean;
  dense?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center text-left transition-all duration-200",
        dense ? "gap-1 rounded px-0 py-0.5" : compact ? "gap-2 rounded-lg px-1 py-1" : "gap-2 rounded-lg px-1.5 py-1.5",
        active ? "bg-slate-100" : "hover:bg-slate-50",
      )}
    >
      <span
        className={cn("shrink-0 rounded-full", dense ? "h-1.5 w-1.5" : "h-2.5 w-2.5")}
        style={{ backgroundColor: color }}
        aria-hidden
      />
      <span
        className={cn(
          "font-medium tracking-tight text-slate-600",
          dense ? "text-[9px] leading-tight" : compact ? "truncate text-xs" : "truncate text-sm",
          !dense && "truncate",
          active && "font-semibold text-slate-900",
        )}
      >
        {label}
      </span>
    </button>
  );
}

export default function MaliRegionMap({ compact, selected, onSelect, mobileHeader }: Props) {
  const selectedId = selected ? matchRegionToMapId(selected) : null;
  const selectedNorm = selected
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

  const selectRegion = (id: MaliMapRegionId) => {
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
    onSelect?.(mapIdToFilterLabel(id));
  };

  const selectFilterLabel = (label: string) => {
    try {
      haptic("light");
    } catch {
      /* ignore */
    }
    onSelect?.(label);
  };

  const mapSvg = (mobileVignette: boolean) => (
    <svg
      viewBox="0 0 1000 949"
      role="img"
      aria-label="Carte interactive des régions du Mali"
      className={cn(
        "w-full shrink-0",
        mobileVignette
          ? "max-h-[4.5rem]"
          : cn("md:w-[55%]", compact ? "max-h-36 sm:max-h-40" : "max-h-80"),
      )}
    >
      {MALI_MAP_REGIONS.map((region) => {
        const colors = REGION_COLORS[region.id];
        const active = selectedId === region.id;
        const dimmed = selectedId && !active;
        return (
          <path
            key={region.id}
            d={region.d}
            role="button"
            tabIndex={0}
            aria-pressed={active}
            aria-label={region.label}
            onClick={() => selectRegion(region.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectRegion(region.id);
              }
            }}
            className="cursor-pointer outline-none transition-opacity"
            fill={colors.fill}
            stroke={active ? "#111827" : colors.stroke}
            strokeWidth={active ? 4 : 1.5}
            opacity={dimmed ? 0.45 : 1}
          />
        );
      })}
    </svg>
  );

  const filterOnlyItems = LEGEND_FILTER_ONLY.map((item) => {
    const itemNorm = item.label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const active = !!selectedNorm && selectedNorm.includes(itemNorm);
    return { ...item, active };
  });

  return (
    <>
      {/* Mobile compact : 3 colonnes (60% / 20% / 20%) */}
      {compact ? (
        <div className="flex w-full items-stretch gap-1 md:hidden">
          <div className="w-[60%] min-w-0">
            {mobileHeader}
            {mapSvg(true)}
          </div>
          <ul className="flex w-[20%] min-w-0 flex-col justify-start gap-0">
            {LEGEND_LEFT.map((id) => {
              const region = MALI_MAP_REGIONS.find((r) => r.id === id);
              if (!region) return null;
              return (
                <li key={id}>
                  <LegendButton
                    dense
                    label={region.label}
                    color={REGION_COLORS[id].fill}
                    active={selectedId === id}
                    onClick={() => selectRegion(id)}
                  />
                </li>
              );
            })}
          </ul>
          <ul className="flex w-[20%] min-w-0 flex-col justify-start gap-0">
            {LEGEND_RIGHT.map((id) => {
              const region = MALI_MAP_REGIONS.find((r) => r.id === id);
              if (!region) return null;
              return (
                <li key={id}>
                  <LegendButton
                    dense
                    label={region.label}
                    color={REGION_COLORS[id].fill}
                    active={selectedId === id}
                    onClick={() => selectRegion(id)}
                  />
                </li>
              );
            })}
            {filterOnlyItems.map((item) => (
              <li key={item.label}>
                <LegendButton
                  dense
                  label={item.label}
                  color={item.color}
                  active={item.active}
                  onClick={() => selectFilterLabel(item.label)}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Desktop / non-compact : layout existant */}
      <div
        className={cn(
          "w-full",
          compact ? "hidden md:flex md:flex-row md:items-center md:gap-4" : "flex flex-col gap-4 md:flex-row md:items-center md:gap-6",
        )}
      >
        {mapSvg(false)}

        <ul
          className={cn(
            "grid min-w-0 flex-1 grid-cols-2 sm:grid-cols-3",
            compact ? "gap-x-2 gap-y-0.5" : "gap-x-3 gap-y-1.5",
          )}
        >
          {LEGEND_ORDER.map((id) => {
            const region = MALI_MAP_REGIONS.find((r) => r.id === id);
            if (!region) return null;
            const colors = REGION_COLORS[id];
            return (
              <li key={id}>
                <LegendButton
                  compact={compact}
                  label={region.label}
                  color={colors.fill}
                  active={selectedId === id}
                  onClick={() => selectRegion(id)}
                />
              </li>
            );
          })}
          {filterOnlyItems.map((item) => (
            <li key={item.label}>
              <LegendButton
                compact={compact}
                label={item.label}
                color={item.color}
                active={item.active}
                onClick={() => selectFilterLabel(item.label)}
              />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
