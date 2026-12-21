"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { ProgressDay } from "@/lib/progress-data";

// ── The vote ledger (GitHub-graph styling) ──────────────────────────────────
// Discrete color steps: red → magenta → purple by day completion ratio.
// No labels, no toggle: the grid self-sizes to the viewport (anchored to
// today), re-computing on resize. Empty = neutral grey; flexed = hollow.

const RED_HUE = 25;
const PURPLE_HUE = 300;
const HUE_DISTANCE = (RED_HUE - PURPLE_HUE + 360) % 360; // 85, short way via magenta

function stepColor(score: number): string {
  const hue = (RED_HUE - HUE_DISTANCE * score + 360) % 360;
  const chroma = 0.14 + 0.08 * score;
  const lightness = 0.60 + 0.07 * score;
  return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}

const LEVELS = [0, 0.25, 0.5, 0.75, 1].map((s) => stepColor(s));
const EMPTY = "oklch(0.945 0 0)";

const BLOCK = 11;
const GAP = 3;
const COL = BLOCK + GAP;
const MIN_WEEKS = 8;
const MAX_WEEKS = 52;

// Viewport width as an external store — hydration-safe (server snapshot null)
// and reactive to resizing without setState-in-effect.
function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange, { passive: true });
  return () => window.removeEventListener("resize", onChange);
}

function levelFor(day: ProgressDay): number {
  return Math.min(4, Math.max(0, Math.round((day.score ?? 0) * 4)));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function tooltip(d: ProgressDay): string {
  const date = new Date(`${d.key}T00:00:00.000Z`);
  const label = `${WEEKDAYS[date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
  if (d.expected === 0) return `${label} · no habits yet`;
  if (d.allFlexed) return `${label} · flexed`;
  return `${label} · ${d.completed}/${d.expected} habits`;
}

export default function ProgressBlocks({
  days,
  todayKey,
}: {
  days: ProgressDay[];
  todayKey: string;
}) {
  const windowWidth = useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth,
    () => null // server: render nothing yet, avoid hydration mismatch
  );

  // Available width inside max-w-3xl page px + card padding; reserve room for
  // the legend's breathing space. One column under full width as safety margin.
  const weeks = useMemo(() => {
    if (windowWidth === null) return null;
    const contentWidth = Math.min(windowWidth, 768) - 66;
    const fit = Math.floor(contentWidth / COL) - 1;
    return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, fit));
  }, [windowWidth]);

  // Columns of 7 (Mon-start), chronological.
  const columns = useMemo(() => {
    const cols: (ProgressDay | null)[][] = [];
    let col: (ProgressDay | null)[] = [];
    const first = days[0];
    if (first) {
      const offset = (new Date(`${first.key}T00:00:00.000Z`).getUTCDay() + 6) % 7;
      for (let i = 0; i < offset; i++) col.push(null);
    }
    for (const d of days) {
      col.push(d);
      if (col.length === 7) {
        cols.push(col);
        col = [];
      }
    }
    if (col.length) cols.push([...col, ...Array.from({ length: 7 - col.length }, () => null)]);
    return cols;
  }, [days]);

  const visible = useMemo(
    () => (weeks === null ? null : columns.slice(Math.max(0, columns.length - weeks))),
    [columns, weeks]
  );

  return (
    <section aria-label="Progress calendar">
      <h2 className="mb-3 text-sm font-medium text-neutral-700">Every square is a day&apos;s votes</h2>

      {/* Fixed-height placeholder until the viewport width is known (no jump) */}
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
            justifyContent: "end", // anchor to today on the right
          }}
        >
          {visible.flat().map((d, i) => {
            if (!d) return <div key={`pad-${i}`} style={{ width: BLOCK, height: BLOCK }} />;
            const isToday = d.key === todayKey;
            let background = EMPTY;
            let boxShadow: string | undefined;
            if (d.expected > 0) {
              if (d.allFlexed) {
                background = "oklch(0.96 0.015 300)";
                boxShadow = "inset 0 0 0 1.5px oklch(0.88 0.03 300)";
              } else {
                background = LEVELS[levelFor(d)];
              }
            }
            return (
              <div
                key={d.key}
                title={tooltip(d)}
                style={{
                  width: BLOCK,
                  height: BLOCK,
                  borderRadius: 2,
                  background,
                  boxShadow: isToday ? "0 0 0 1.5px oklch(0.45 0 0)" : boxShadow,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-neutral-400">
        <span>none</span>
        {LEVELS.map((c) => (
          <div key={c} className="size-[11px] rounded-[2px]" style={{ background: c }} />
        ))}
        <span>all habits complete</span>
      </div>
    </section>
  );
}
