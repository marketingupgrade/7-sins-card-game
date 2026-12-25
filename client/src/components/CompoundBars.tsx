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
 * On a card, `sin` dresses the bars in that sin's own look (flames for
 * Wrath, coin stacks for Greed...). Everything is plain CSS on the bar
 * itself: no extra elements, no filters, nothing animated.
 */
import { memo, type CSSProperties } from "react";
import type { SinName } from "@/lib/sinColors";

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
  sm: { num: 10, label: 8, gap: 3, minCol: 18, crown: 4 },
  md: { num: 12, label: 9, gap: 4, minCol: 24, crown: 5 },
  lg: { num: 15, label: 10, gap: 6, minCol: 30, crown: 7 },
} as const;

/**
 * One look per sin.
 *
 * `fill` runs foot to tip and is stretched over the whole chart, not over
 * each bar: a short bar only shows the foot of it, a tall one reaches the
 * bright end. So the bars visibly heat up as the effect compounds.
 * `texture` repeats over the fill. `crown` cuts the top of the bar into the
 * sin's shape; it gets the depth of the cut in px.
 */
interface SinLook {
  fill: string;
  texture?: (crown: number) => string[];
  crown: (crown: number) => CSSProperties;
  text: string;
}

const mask = (value: string): CSSProperties => ({ mask: value, WebkitMask: value });

const SIN_LOOK: Record<SinName, SinLook> = {
  // Flames: embers at the foot, white-hot at the tip, tongues on top.
  wrath: {
    fill: "linear-gradient(to top, oklch(0.40 0.17 22), oklch(0.58 0.23 27) 40%, oklch(0.72 0.20 48) 74%, oklch(0.91 0.15 92))",
    crown: (c) => ({
      clipPath: `polygon(0 100%, 0 ${c}px, 17% ${c * 0.3}px, 35% ${c}px, 60% 0, 80% ${c * 0.85}px, 100% ${c * 0.2}px, 100% 100%)`,
    }),
    text: "oklch(0.80 0.17 45)",
  },
  // A stack of coins, rounded like a cylinder catching the light.
  greed: {
    fill: "linear-gradient(to top, oklch(0.58 0.12 72), oklch(0.78 0.16 84) 55%, oklch(0.93 0.14 96))",
    texture: () => [
      "linear-gradient(to right, oklch(0 0 0 / 0.38), transparent 30%, oklch(1 0 0 / 0.38) 46%, transparent 64%, oklch(0 0 0 / 0.42))",
      "repeating-linear-gradient(to top, transparent 0 3px, oklch(0.24 0.06 75 / 0.9) 3px 4px)",
    ],
    crown: () => ({ borderRadius: "45% 45% 0 0 / 3px 3px 0 0" }),
    text: "oklch(0.87 0.15 88)",
  },
  // A thorn: serpent scales drawn up into a venom-bright point.
  envy: {
    fill: "linear-gradient(to top, oklch(0.32 0.10 158), oklch(0.52 0.17 155) 45%, oklch(0.70 0.20 150) 80%, oklch(0.88 0.20 135))",
    texture: () => [
      "repeating-linear-gradient(45deg, oklch(0 0 0 / 0.24) 0 1px, transparent 1px 4px)",
      "repeating-linear-gradient(-45deg, oklch(0 0 0 / 0.24) 0 1px, transparent 1px 4px)",
    ],
    crown: (c) => ({
      clipPath: `polygon(0 100%, 0 ${c * 1.7}px, 30% ${c}px, 50% 0, 70% ${c}px, 100% ${c * 1.7}px, 100% 100%)`,
    }),
    text: "oklch(0.80 0.18 152)",
  },
  // Marble columns: fluted shaft, a capital on top, a plinth below.
  pride: {
    fill: "linear-gradient(to top, oklch(0.66 0.012 80), oklch(0.86 0.012 85) 50%, oklch(0.985 0.004 90))",
    texture: (c) => {
      const cap = Math.round(c * 0.6);
      return [
        `linear-gradient(to bottom, oklch(0.99 0.005 90) 0 ${cap}px, oklch(0.80 0.13 85) ${cap}px ${cap + 1}px, transparent ${cap + 1}px)`,
        "repeating-linear-gradient(to right, transparent 0 3px, oklch(0.35 0.01 80 / 0.45) 3px 4px)",
      ];
    },
    crown: (c) => {
      const cap = Math.round(c * 0.6);
      return {
        clipPath: `polygon(0 0, 100% 0, 100% ${cap}px, 86% ${cap + 1}px, 86% calc(100% - 2px), 100% calc(100% - 2px), 100% 100%, 0 100%, 0 calc(100% - 2px), 14% calc(100% - 2px), 14% ${cap + 1}px, 0 ${cap}px)`,
      };
    },
    text: "oklch(0.95 0.012 88)",
  },
  // Silk with a sheen, closing in the two lobes of a heart.
  lust: {
    fill: "linear-gradient(to top, oklch(0.36 0.13 350), oklch(0.60 0.21 352) 50%, oklch(0.80 0.16 356))",
    texture: () => ["linear-gradient(100deg, transparent 18%, oklch(1 0 0 / 0.42) 36%, transparent 54%)"],
    crown: (c) =>
      mask(
        `radial-gradient(ellipse 25.5% ${c}px at 25% ${c}px, #000 97%, transparent 100%), ` +
          `radial-gradient(ellipse 25.5% ${c}px at 75% ${c}px, #000 97%, transparent 100%), ` +
          `linear-gradient(#000, #000) 0 ${c}px / 100% calc(100% - ${c}px) no-repeat`,
      ),
    text: "oklch(0.81 0.16 352)",
  },
  // Something has taken a bite out of each one.
  gluttony: {
    fill: "linear-gradient(to top, oklch(0.36 0.09 52), oklch(0.55 0.13 58) 45%, oklch(0.72 0.15 68) 80%, oklch(0.88 0.14 86))",
    texture: () => ["linear-gradient(to right, oklch(1 0 0 / 0.22) 0 2px, transparent 2px)"],
    crown: (c) => ({
      borderRadius: "3px 0 0 0",
      ...mask(`radial-gradient(ellipse 44% ${c * 1.15}px at 74% 0, transparent 95%, #000 100%)`),
    }),
    text: "oklch(0.80 0.14 68)",
  },
  // Too tired to stand up straight.
  sloth: {
    fill: "linear-gradient(to top, oklch(0.30 0.09 278), oklch(0.47 0.15 282) 50%, oklch(0.68 0.16 292))",
    texture: () => ["linear-gradient(to bottom, oklch(1 0 0 / 0.16), transparent 55%)"],
    crown: (c) => ({ clipPath: `polygon(0 100%, 0 0, 100% ${c * 1.1}px, 100% 100%)` }),
    text: "oklch(0.79 0.13 288)",
  },
};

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
  /** Dress the bars in this sin's look (cards). Without it they take the tone's plain colour. */
  sin?: SinName;
  className?: string;
}

/** A bar in its sin's look. A stub too short to carry the crown stays a plain block. */
function sinBar(look: SinLook, crown: number, h: number, chartHeight: number): CSSProperties {
  const texture = look.texture?.(crown) ?? [];
  return {
    backgroundImage: [...texture, look.fill].join(", "),
    // Textures cover the bar; the fill (last layer) spans the whole chart.
    backgroundSize: [...texture.map(() => "auto"), `100% ${chartHeight}px`].join(", "),
    backgroundPosition: "50% 100%",
    backgroundRepeat: "no-repeat",
    ...(h >= crown * 2 + 2 ? look.crown(crown) : null),
  };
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
  sin,
  className = "",
}: CompoundBarsProps) {
  const sz = SIZES[size];
  const look = sin ? SIN_LOOK[sin] : null;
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
                  color: mag === 0 ? "oklch(0.5 0 0 / 0.5)" : changed ? "oklch(0.92 0.12 85)" : (look?.text ?? color.text),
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
                  ...(look ? sinBar(look, sz.crown, h, height) : { background: color.bar }),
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
            {/* The ground the bars stand on. On a card the bars wear the sin's
                colour, so the ground carries what the effect does (harm, help, ward). */}
            <div
              className="w-full"
              style={look && mag > 0 ? { height: 2, background: color.bar, opacity: 0.85 } : { height: 1, background: "oklch(1 0 0 / 0.14)" }}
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
