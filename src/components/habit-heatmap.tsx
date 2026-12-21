"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { HabitDayColor } from "@/lib/progress-data";

// Per-habit heatmap on the habit detail page — same geometry and
// viewport-fit sizing as the vote ledger, binary semantics for one habit:
// purple = done, red = missed, hollow = flexed, grey = pending/no-habit-yet.

const BLOCK = 11;
const GAP = 3;
const COL = BLOCK + GAP;
const MIN_WEEKS = 8;
const MAX_WEEKS = 52;

const PURPLE = "oklch(0.67 0.22 300)";
const RED = "oklch(0.60 0.14 25)";
const PENDING = "oklch(0.93 0 0)";
const NONE = "oklch(0.965 0 0)";

const COLORS: Record<HabitDayColor, string> = {
  completed: PURPLE,
  missed: RED,
  flexed: "oklch(0.96 0.015 300)",
  pending: PENDING,
  none: NONE,
};

const OUTLINE: Partial<Record<HabitDayColor, string>> = {
  flexed: "inset 0 0 0 1.5px oklch(0.88 0.03 300)",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function tooltip(color: HabitDayColor, key: string): string {
  const date = new Date(`${key}T00:00:00.000Z`);
  const label = `${WEEKDAYS[date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
  switch (color) {
    case "completed": return `${label} · done`;
    case "missed": return `${label} · missed`;
    case "flexed": return `${label} · flexed`;
    case "pending": return `${label} · today, not yet`;
    default: return `${label} · not scheduled`;
  }
}

function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange, { passive: true });
  return () => window.removeEventListener("resize", onChange);
}

export default function HabitHeatmap({
  days,
}: {
  days: { key: string; color: HabitDayColor }[];
}) {
  const windowWidth = useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth,
    () => null
  );

  const weeks = useMemo(() => {
    if (windowWidth === null) return null;
    const contentWidth = Math.min(windowWidth, 768) - 34;
    const fit = Math.floor(contentWidth / COL) - 1;
    return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, fit));
  }, [windowWidth]);

  const columns = useMemo(() => {
    type Day = { key: string; color: HabitDayColor };
    const cols: Day[][] = [];
    let col: Day[] = [];
    const first = days[0];
    if (first) {
      const offset = (new Date(`${first.key}T00:00:00.000Z`).getUTCDay() + 6) % 7;
      for (let i = 0; i < offset; i++) col.push({ key: `pad-${i}`, color: "none" });
    }
    for (const d of days) {
      col.push(d);
      if (col.length === 7) {
        cols.push(col);
        col = [];
      }
    }
    if (col.length) cols.push([...col, ...Array.from({ length: 7 - col.length }, () => ({ key: `pad-e-${col.length}`, color: "none" as HabitDayColor }))]);
    return cols;
  }, [days]);

  const visible = useMemo(
    () => (weeks === null ? null : columns.slice(Math.max(0, columns.length - weeks))),
    [columns, weeks]
  );

  return (
    <div>
      {visible === null ? (
        <div style={{ height: 7 * BLOCK + 6 * GAP }} aria-hidden />
      ) : (
        <div className="grid"
          style={{
            gridAutoFlow: "column",
            gridTemplateRows: `repeat(7, ${BLOCK}px)`,
            gridAutoColumns: `${BLOCK}px`,
            columnGap: GAP,
            rowGap: GAP,
            justifyContent: "end",
          }}
        >
          {visible.flat().map((d, i) => {
            const isPad = d.key.startsWith("pad-");
            return (
              <div
                key={`${d.key}-${i}`}
                title={isPad ? undefined : tooltip(d.color, d.key)}
                style={{
                  width: BLOCK,
                  height: BLOCK,
                  borderRadius: 2,
                  background: COLORS[d.color],
                  boxShadow: OUTLINE[d.color],
                }}
              />
            );
          })}
        </div>
      )}

      <div className="mt-3 flex items-center gap-3 text-[10px] text-neutral-400">
        <span className="flex items-center gap-1">
          <span className="size-[11px] rounded-[2px]" style={{ background: PURPLE }} /> done
        </span>
        <span className="flex items-center gap-1">
          <span className="size-[11px] rounded-[2px]" style={{ background: RED }} /> missed
        </span>
        <span className="flex items-center gap-1">
          <span className="size-[11px] rounded-[2px]" style={{ background: "oklch(0.96 0.015 300)", boxShadow: OUTLINE.flexed }} /> flexed
        </span>
      </div>
    </div>
  );
}
