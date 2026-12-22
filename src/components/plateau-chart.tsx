// Plateau of Latent Potential chart (EPIC-09). Server-rendered SVG — no
// interactivity, no motion (nothing to reduce). Cumulative identity votes:
// the book's "valley before the slope", drawn.

import type { PlateauData, PlateauSeries } from "@/lib/plateau-data";

const W = 700;
const H = 260;
const PAD = { top: 20, right: 20, bottom: 26, left: 44 };

// Quiet palette, same family as the ledger.
const COLORS = ["#8b5cf6", "#d946ef", "#ef4444", "#a3a3a3"];

function yMaxFor(series: PlateauSeries[]): number {
  const max = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.v)));
  // round up to a friendly number
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  return Math.ceil(max / pow) * pow;
}

function niceLabel(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`;
}

export default function PlateauChart({ data }: { data: PlateauData }) {
  const { series, today } = data;
  const days = series[0]?.points.length ?? 0;
  const yMax = yMaxFor(series);

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (days <= 1 ? innerW : (i / (days - 1)) * innerW);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const monthTicks: { x: number; label: string }[] = [];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  {
    const first = series[0]?.points[0];
    if (first) {
      let prevMonth = "";
      series[0].points.forEach((p, i) => {
        const d = new Date(`${p.key}T00:00:00.000Z`);
        const m = MONTHS[d.getUTCMonth()];
        if (m !== prevMonth) {
          monthTicks.push({ x: x(i), label: m });
          prevMonth = m;
        }
      });
    }
  }

  const gridLines = [0.25, 0.5, 0.75, 1].map((f) => ({
    y: y(yMax * f),
    label: niceLabel(Math.round(yMax * f)),
  }));

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Cumulative identity votes over time">
        {/* grid */}
        {gridLines.map((g) => (
          <g key={g.y}>
            <line x1={PAD.left} x2={W - PAD.right} y1={g.y} y2={g.y} stroke="#f0f0f0" strokeWidth="1" />
            <text x={PAD.left - 8} y={g.y + 3} textAnchor="end" fontSize="10" fill="#a3a3a3">{g.label}</text>
          </g>
        ))}
        {/* month ticks */}
        {monthTicks.map((t, i) => (
          <text key={i} x={t.x} y={H - 8} fontSize="10" fill="#a3a3a3">{t.label}</text>
        ))}

        {/* one quiet area+line per identity */}
        {series.map((s, si) => {
          const color = COLORS[si % COLORS.length];
          const line = s.points.map((p, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(p.v)}`).join(" ");
          const area = `${line} L ${x(s.points.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`;
          const last = s.points[s.points.length - 1];
          return (
            <g key={s.identity}>
              <path d={area} fill={color} opacity="0.08" />
              <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
              {last.key === today && (
                <>
                  <circle cx={x(s.points.length - 1)} cy={y(last.v)} r="3.5" fill={color} />
                  <text
                    x={x(s.points.length - 1) - 6}
                    y={y(last.v) - 8}
                    textAnchor="end"
                    fontSize="11"
                    fill={color}
                  >
                    {s.total} — {s.identity}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {/* the valley annotation */}
        <text x={PAD.left + 4} y={PAD.top + 12} fontSize="10" fill="#a3a3a3">
          the plateau of latent potential — compounding is invisible until it isn&apos;t
        </text>
      </svg>

      {/* legend */}
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-neutral-500">
        {series.map((s, si) => (
          <span key={s.identity} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: COLORS[si % COLORS.length] }} />
            I am {s.identity}
          </span>
        ))}
      </div>
    </div>
  );
}
