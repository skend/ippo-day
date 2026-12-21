"use client";

import { useMemo, useState } from "react";
import type { ProgressDay } from "@/lib/progress-data";

// ── The vote ledger ─────────────────────────────────────────────────────────
// One block per day; color encodes that day's completion ratio across all
// habits. Red → magenta → purple in OKLCH (hue travels the short way, so the
// midpoint is magenta — never green). Everything unscheduled is quiet neutral;
// flexed days are hollow (forgiveness visible, neutral — not failure).

const RED_HUE = 25;
const PURPLE_HUE = 300;
// Short-way hue distance red → purple (decreasing through magenta).
const HUE_DISTANCE = (RED_HUE - PURPLE_HUE + 360) % 360; // 85

function scoreToColor(score: number): string {
  const hue = (RED_HUE - HUE_DISTANCE * score + 360) % 360;
  const chroma = 0.13 + 0.11 * score;
  const lightness = 0.58 + 0.06 * score;
  return `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}

function legendGradient(): string {
  const stops = Array.from({ length: 7 }, (_, i) => {
    const s = i / 6;
    return `${scoreToColor(s)} ${(s * 100).toFixed(0)}%`;
  }).join(", ");
  return `linear-gradient(to right, ${stops})`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function tooltip(d: ProgressDay): string {
  const date = new Date(`${d.key}T00:00:00.000Z`);
  const label = `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][date.getUTCDay()]} ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
  if (d.expected === 0) return `${label} · no habits yet`;
  if (d.allFlexed) return `${label} · flexed`;
  return `${label} · ${d.completed}/${d.expected} habits`;
}

function DayBlock({ day, isToday }: { day: ProgressDay; isToday: boolean }) {
  const base = "size-3 rounded-[3px]";
  let style: React.CSSProperties;
  let cls = base;
  if (day.expected === 0) {
    style = { backgroundColor: "oklch(0.93 0 0)" };
  } else if (day.allFlexed) {
    style = { backgroundColor: "transparent", boxShadow: "inset 0 0 0 1.5px oklch(0.85 0.03 300)" };
  } else {
    style = { backgroundColor: scoreToColor(day.score ?? 0) };
  }
  if (isToday) cls += " ring-2 ring-neutral-900 ring-offset-1";
  return <div className={cls} style={style} title={tooltip(day)} />;
}

export default function ProgressBlocks({
  days,
  todayKey,
}: {
  days: ProgressDay[];
  todayKey: string;
}) {
  const [showYear, setShowYear] = useState(false);

  // Pad the front so the grid starts on a Monday column.
  const aligned = useMemo(() => {
    const first = days[0];
    if (!first) return days;
    const offset = (new Date(`${first.key}T00:00:00.000Z`).getUTCDay() + 6) % 7;
    const pads: (ProgressDay | null)[] = Array.from({ length: offset }, () => null);
    return [...pads, ...days] as (ProgressDay | null)[];
  }, [days]);

  const visible = showYear ? aligned : aligned.slice(Math.max(0, aligned.length - 26 * 7 - 6));

  // Month labels: above the first column whose first non-pad day starts a month.
  const monthTicks = useMemo(() => {
    const cols: (string | null)[] = [];
    for (let c = 0; c < visible.length; c += 7) {
      const cell = visible[c];
      if (cell) {
        const d = new Date(`${cell.key}T00:00:00.000Z`);
        const prev = c > 0 ? visible[c - 7] : null;
        cols.push(!prev || prev.key.slice(0, 7) !== cell.key.slice(0, 7) ? MONTHS[d.getUTCMonth()] : null);
      } else cols.push(null);
    }
    return cols;
  }, [visible]);

  return (
    <section aria-label="Progress calendar">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-neutral-700">Every square is a day&apos;s votes</h2>
        <button
          onClick={() => setShowYear((s) => !s)}
          className="text-xs text-neutral-400 underline-offset-2 hover:underline"
        >
          {showYear ? "Half year" : "Full year"}
        </button>
      </div>

      <div className="overflow-x-auto pb-1">
        <div style={{ width: "fit-content" }}>
          <div
            className="mb-1 grid"
            style={{ gridAutoFlow: "column", gridTemplateRows: "repeat(1, 12px)", columnGap: "3px", gridAutoColumns: "12px" }}
          >
            {monthTicks.map((m, i) => (
              <div key={i} className="relative h-3 w-3">
                {m && <span className="absolute left-0 top-0 whitespace-nowrap text-neutral-400">{m}</span>}
              </div>
            ))}
          </div>
          <div
            className="grid"
            style={{ gridAutoFlow: "column", gridTemplateRows: "repeat(7, 12px)", columnGap: "3px", rowGap: "3px", gridAutoColumns: "12px" }}
          >
            {visible.map((d, i) =>
              d ? (
                <DayBlock key={d.key} day={d} isToday={d.key === todayKey} />
              ) : (
                <div key={`pad-${i}`} className="size-3" />
              )
            )}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 text-xs text-neutral-400">
        <span>none</span>
        <div className="h-2 w-24 rounded-full" style={{ background: legendGradient() }} />
        <span>all habits</span>
      </div>
    </section>
  );
}
