"use client";

import { useMemo, useState } from "react";
import type { ProgressDay } from "@/lib/progress-data";

// ── The vote ledger (GitHub-graph styling) ──────────────────────────────────
// Discrete color steps like GitHub's contribution graph, but our scale is
// red → magenta → purple by day completion ratio. Empty = neutral grey;
// fully-flexed = hollow (forgiveness visible, neutral).

const RED_HUE = 25;
const PURPLE_HUE = 300;
const HUE_DISTANCE = (RED_HUE - PURPLE_HUE + 360) % 360; // 85, short way via magenta

function stepColor(score: number): string {
  const hue = (RED_HUE - HUE_DISTANCE * score + 360) % 360;
  const chroma = 0.14 + 0.08 * score;
  const lightness = 0.60 + 0.07 * score;
  return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}

// Five discrete levels, GitHub-style.
const LEVELS = [0, 0.25, 0.5, 0.75, 1].map((s) => stepColor(s));
const EMPTY = "oklch(0.945 0 0)"; // near-GitHub #ebedf0

function levelFor(day: ProgressDay): number {
  // score 0 → level 0 (red) … 1 → level 4 (purple)
  return Math.min(4, Math.max(0, Math.round((day.score ?? 0) * 4)));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const BLOCK = 11; // px
const GAP = 3;

function tooltip(d: ProgressDay): string {
  const date = new Date(`${d.key}T00:00:00.000Z`);
  const label = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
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
  const [showYear, setShowYear] = useState(true);

  // Columns of 7 (Mon-start); GitHub shows a year by default.
  const columns = useMemo(() => {
    const cols: (ProgressDay | null)[][] = [];
    let col: (ProgressDay | null)[] = [];
    // Align the first column to Monday.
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
    () => (showYear ? columns : columns.slice(Math.max(0, columns.length - 26))),
    [columns, showYear]
  );

  // Month labels: x-position of the first column starting a new month.
  const monthLabels = useMemo(() => {
    const out: { x: number; label: string }[] = [];
    visible.forEach((col, c) => {
      const cell = col.find((d) => d !== null);
      if (!cell) return;
      const prevCol = visible[c - 1];
      const prev = prevCol?.find((d) => d !== null);
      if (!prev || prev.key.slice(0, 7) !== cell.key.slice(0, 7)) {
        const m = MONTHS[new Date(`${cell.key}T00:00:00.000Z`).getUTCMonth()];
        if (out.length === 0 || out[out.length - 1].label !== m) {
          out.push({ x: c * (BLOCK + GAP), label: m });
        }
      }
    });
    return out;
  }, [visible]);

  return (
    <section aria-label="Progress calendar">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-neutral-700">Every square is a day&apos;s votes</h2>
        <button
          onClick={() => setShowYear((s) => !s)}
          className="text-xs text-neutral-400 underline-offset-2 hover:underline"
        >
          {showYear ? "Half year" : "Full year"}
        </button>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-block">
          {/* Month labels */}
          <div className="relative mb-1" style={{ height: 14, marginLeft: 26 }}>
            {monthLabels.map((m, i) => (
              <span
                key={i}
                className="absolute top-0 text-[10px] leading-[14px] text-neutral-400"
                style={{ left: m.x }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex">
            {/* Weekday labels (Mon / Wed / Fri rows) */}
            <div
              className="mr-[3px] shrink-0 text-[10px] text-neutral-400"
              style={{ width: 23, display: "grid", gridTemplateRows: `repeat(7, ${BLOCK}px)`, rowGap: GAP }}
            >
              {["Mon", "", "Wed", "", "Fri", "", ""].map((label, i) => (
                <div key={i} className="leading-[11px]">{label}</div>
              ))}
            </div>

            {/* Blocks */}
            <div
              className="grid"
              style={{
                gridAutoFlow: "column",
                gridTemplateRows: `repeat(7, ${BLOCK}px)`,
                gridAutoColumns: `${BLOCK}px`,
                columnGap: GAP,
                rowGap: GAP,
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
                      boxShadow: isToday
                        ? "0 0 0 1.5px oklch(0.45 0 0)"
                        : boxShadow,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-2 flex items-center gap-1.5 text-[10px] text-neutral-400">
        <span>none</span>
        {LEVELS.map((c) => (
          <div key={c} className="size-[11px] rounded-[2px]" style={{ background: c }} />
        ))}
        <span>all habits</span>
      </div>
    </section>
  );
}
