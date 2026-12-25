/**
 * CompoundBars — the game's one chart.
 *
 * A row of bars, one per rite, each with its number on top. It is used on
 * cards ("what this does, tick by tick") and on player panels ("what is
 * already coming"), so the same shape means the same thing everywhere:
 * taller every rite = it is compounding.
 *
 * `pending` adds what the player's current selection would stack on top:
 * drawn as a hatched cap on the bar, and the number shows the new total.
 *
 * Bars animate their height: they are a few px wide and only change when
 * the game state or the selection does, so the layout cost is nil.
 */
import { memo } from "react";

export type BarTone = "harm" | "help" | "ward" | "neutral";

const TONE: Record<BarTone, { bar: string; text: string }> = {
  harm: { bar: "oklch(0.62 0.22 25)", text: "oklch(0.74 0.19 25)" },
  help: { bar: "oklch(0.70 0.17 150)", text: "oklch(0.80 0.16 150)" },
  ward: { bar: "oklch(0.75 0.11 210)", text: "oklch(0.83 0.10 210)" },
  neutral: { bar: "oklch(0.78 0.12 80)", text: "oklch(0.86 0.10 80)" },
};

const SIZES = {
  sm: { num: 10, label: 8, gap: 3, minCol: 18 },
  md: { num: 12, label: 9, gap: 4, minCol: 24 },
  lg: { num: 15, label: 10, gap: 6, minCol: 30 },
} as const;

interface CompoundBarsProps {
  /** One value per rite. Sign decides colour when `tone` is "auto": negative = harm. */
  values: readonly number[];
  /** What the current selection would add, per rite (signed like `values`). */
  pending?: readonly number[];
  /** Caption under each bar (e.g. rite numbers). */
  labels?: readonly string[];
  tone?: BarTone | "auto";
  /** Show "+"/"−" in front of numbers (forecasts) or plain magnitudes (cards). */
  signed?: boolean;
  size?: keyof typeof SIZES;
  /** Height of the bar area in px. */
  height?: number;
  /** Shared scale, so several charts can be compared. Defaults to this chart's own max. */
  scaleMax?: number;
  /** Fixed column width in px (chart hugs its content). Default: columns share the width. */
  colWidth?: number;
  /** Widest a bar may get, in px. */
  barWidth?: number;
  /** How many leading bars have landed; the rest are drawn faint. Default: all. */
  lit?: number;
  className?: string;
}

const CompoundBars = memo(function CompoundBars({
  values,
  pending,
  labels,
  tone = "auto",
  signed = false,
  size = "md",
  height = 44,
  scaleMax,
  colWidth,
  barWidth = 26,
  lit,
  className = "",
}: CompoundBarsProps) {
  const sz = SIZES[size];
  const totals = values.map((v, i) => v + (pending?.[i] ?? 0));
  const max = Math.max(1, scaleMax ?? 0, ...totals.map(Math.abs), ...values.map(Math.abs));

  return (
    <div className={`flex items-end ${className}`} style={{ gap: sz.gap }}>
      {totals.map((total, i) => {
        const base = values[i];
        const add = pending?.[i] ?? 0;
        const changed = add !== 0;
        const t: BarTone = tone === "auto" ? (total < 0 ? "harm" : total > 0 ? "help" : "neutral") : tone;
        const color = TONE[t];
        const mag = Math.abs(total);
        // Part of the bar that was already there before the selection: only
        // meaningful when the selection pushes the same way.
        const sameWay = base !== 0 && Math.sign(base) === Math.sign(total) && Math.abs(base) < mag;
        const solidShare = !changed ? 1 : sameWay ? Math.abs(base) / mag : 0;
        const h = mag === 0 ? 0 : Math.max(3, Math.round((mag / max) * height));
        const text = mag === 0 ? "·" : `${signed ? (total < 0 ? "−" : "+") : ""}${mag}`;

        return (
          <div
            key={i}
            className={`flex flex-col items-center ${colWidth ? "shrink-0" : "flex-1"}`}
            style={{
              ...(colWidth ? { width: colWidth } : { minWidth: sz.minCol }),
              opacity: lit !== undefined && i >= lit ? 0.3 : 1,
              transition: "opacity 250ms",
            }}
          >
            {/* Number sits on top of its bar; both stand on the baseline. */}
            <div className="w-full flex flex-col items-center justify-end" style={{ height: height + sz.num + 4 }}>
              <span
                className="font-black tabular-nums leading-none"
                style={{
                  fontFamily: "var(--font-heading)",
                  fontSize: sz.num,
                  marginBottom: 3,
                  color: mag === 0 ? "oklch(0.5 0 0 / 0.5)" : changed ? "oklch(0.92 0.12 85)" : color.text,
                }}
              >
                {text}
              </span>
              <div
                className="relative w-full rounded-t-[3px] overflow-hidden"
                style={{
                  maxWidth: barWidth,
                  height: h,
                  transition: "height 400ms ease-out",
                  background: color.bar,
                  boxShadow: changed && h > 0 ? "0 0 0 1px oklch(0.92 0.12 85 / 0.9)" : undefined,
                }}
              >
                {changed && (
                  // Hatched cap = what the selection adds (whole bar when it
                  // reverses or reduces what was there).
                  <div
                    className="absolute inset-x-0 top-0"
                    style={{
                      height: `${(1 - solidShare) * 100}%`,
                      background:
                        "repeating-linear-gradient(135deg, oklch(1 0 0 / 0.55) 0 2px, transparent 2px 5px)",
                    }}
                  />
                )}
              </div>
            </div>
            <div className="w-full h-px" style={{ background: "oklch(1 0 0 / 0.14)" }} />
            {labels && (
              <span
                className="uppercase tabular-nums leading-none"
                style={{
                  fontFamily: "var(--font-heading)",
                  fontSize: sz.label,
                  marginTop: 3,
                  letterSpacing: "0.08em",
                  color: i === 0 ? "oklch(0.8 0.1 80 / 0.8)" : "oklch(0.7 0 0 / 0.4)",
                }}
              >
                {labels[i]}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
});

export default CompoundBars;
