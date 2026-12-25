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
 *
 * On a card, `sin` draws the bars as that sin (flames for Wrath, coin
 * stacks for Greed...): see SinBar. Those move only while `live`, which is
 * for the one card in focus, never for a whole hand.
 */
import { memo, useId } from "react";
import type { SinName } from "@/lib/sinColors";
import SinBar, { SinBarDefs, SIN_BAR_GLOW, SIN_BAR_TEXT } from "./SinBar";

export type BarTone = "harm" | "help" | "ward" | "neutral";

const TONE: Record<BarTone, { bar: string; text: string }> = {
  harm: { bar: "oklch(0.62 0.22 25)", text: "oklch(0.74 0.19 25)" },
  help: { bar: "oklch(0.70 0.17 150)", text: "oklch(0.80 0.16 150)" },
  ward: { bar: "oklch(0.75 0.11 210)", text: "oklch(0.83 0.10 210)" },
  neutral: { bar: "oklch(0.78 0.12 80)", text: "oklch(0.86 0.10 80)" },
};

/** The colour that says what an effect does, for a label next to sin-dressed bars. */
export function toneColor(tone: BarTone): string {
  return TONE[tone].text;
}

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
  /** Draw the bars as this sin (cards; `pending` does not apply). Without it they take the tone's plain colour. */
  sin?: SinName;
  /** Let the sin's drawing move. One chart at a time. */
  live?: boolean;
  /** Room for the whole chart in px: columns narrow to fit it. */
  fit?: number;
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
  colWidth: wantedCol,
  barWidth: wantedBar = 26,
  lit,
  sin,
  live = false,
  fit,
  className = "",
}: CompoundBarsProps) {
  const sz = SIZES[size];
  const uid = `sb${useId().replace(/\W/g, "")}`;
  const n = Math.max(1, values.length);
  const colWidth = wantedCol && fit ? Math.min(wantedCol, Math.floor((fit - sz.gap * (n - 1)) / n)) : wantedCol;
  const barWidth = colWidth ? Math.min(wantedBar, colWidth) : wantedBar;
  const totals = values.map((v, i) => v + (pending?.[i] ?? 0));
  const max = Math.max(1, scaleMax ?? 0, ...totals.map(Math.abs), ...values.map(Math.abs));

  return (
    <div
      className={`relative flex items-end ${sin ? "sin-bars" : ""} ${sin && colWidth ? "w-fit" : ""} ${className}`}
      data-live={sin && live ? "" : undefined}
      style={{
        gap: sz.gap,
        // The bars light the card behind them, fading out before the edges.
        ...(sin ? { backgroundImage: `radial-gradient(ellipse 50% 80% at 50% 100%, ${SIN_BAR_GLOW[sin]}, transparent)` } : null),
      }}
    >
      {sin && <SinBarDefs sin={sin} uid={uid} height={height} />}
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
        const h = mag === 0 ? 0 : Math.max(sin ? 5 : 3, Math.round((mag / max) * height));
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
                  color: mag === 0 ? "oklch(0.5 0 0 / 0.5)" : changed ? "oklch(0.92 0.12 85)" : sin ? SIN_BAR_TEXT[sin] : color.text,
                }}
              >
                {text}
              </span>
              {sin ? (
                h > 0 && (
                  <div className={lit !== undefined && i < lit ? "sb-land" : undefined}>
                    <SinBar sin={sin} uid={uid} w={barWidth} h={h} seed={i} peak={i === totals.length - 1 && mag === max} />
                  </div>
                )
              ) : (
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
              )}
            </div>
            {/* The ground the bars stand on. On a card the bars wear the sin's
                colour, so the ground carries what the effect does (harm, help, ward). */}
            <div
              className="w-full"
              style={sin && mag > 0 ? { height: 2, background: color.bar, opacity: 0.85 } : { height: 1, background: "oklch(1 0 0 / 0.14)" }}
            />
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
