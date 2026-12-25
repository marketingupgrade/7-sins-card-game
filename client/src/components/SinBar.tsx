/**
 * SinBar — one bar of a card's compound chart, painted as the sin itself.
 *
 *   wrath     obsidian that cracks open and burns
 *   greed     a hoard of coins, clawed at by the dead
 *   envy      a coiled serpent that rises and spreads its hood
 *   pride     a gothic monument, crowned in light
 *   lust      black thorns and roses around a burning heart
 *   gluttony  a totem of maws, fed from inside
 *   sloth     a tomb candle that has drowned its sleepers
 *
 * Every sin is painted three times (a low, b middle, c tall), in the style of
 * the card art. A bar takes the painting whose shape is closest to its own,
 * squeezes it a little, and lets the rest sink into the ground: the top of
 * the painting is always the value, so it still reads as a bar chart.
 *
 * Each painting has a "-glow" twin holding only the parts that burn, blurred.
 * Motion is that twin's opacity plus three embers (index.css, "sin bars"),
 * and off unless the chart is live: a hand holds up to ten cards, and only
 * the one in focus may move.
 */
import type { SinName } from "@/lib/sinColors";

const ART = import.meta.glob<string>("../assets/sin-bars/*.webp", { eager: true, import: "default", query: "?no-inline" });
const url = (sin: SinName, stage: string) => ART[`../assets/sin-bars/${sin}-${stage}.webp`];

/** Height / width of the low, middle and tall painting. */
const SHAPE: Record<SinName, readonly [number, number, number]> = {
  wrath: [0.755, 1.411, 2.453],
  greed: [0.547, 1.0, 2.385],
  envy: [0.578, 1.141, 2.255],
  pride: [0.781, 1.688, 2.255],
  lust: [0.698, 1.115, 2.385],
  gluttony: [0.729, 1.109, 2.339],
  sloth: [0.578, 1.224, 2.38],
};
const STAGES = ["a", "b", "c"] as const;
/** How far a painting may be squeezed before it is cut off at the ground instead. */
const SQUEEZE = 0.82;

/** Which painting a bar of w × h shows, and how tall it is drawn (the part below h is under the ground). */
export function sinBarArt(sin: SinName, w: number, h: number): { stage: (typeof STAGES)[number]; artHeight: number } {
  const shape = SHAPE[sin];
  const want = h / w;
  let best = 0;
  for (let i = 1; i < shape.length; i++) {
    if (Math.abs(Math.log(shape[i] / want)) < Math.abs(Math.log(shape[best] / want))) best = i;
  }
  // The low painting is a mound: it flattens well, and cutting it would leave only its tips.
  const artHeight = best === 0 ? h : Math.max(h, Math.round(shape[best] * SQUEEZE * w));
  return { stage: STAGES[best], artHeight };
}

/** Colour of the numbers standing on each sin's bars. */
export const SIN_BAR_TEXT: Record<SinName, string> = {
  wrath: "oklch(0.82 0.16 55)",
  greed: "oklch(0.88 0.15 90)",
  envy: "oklch(0.88 0.19 125)",
  pride: "oklch(0.95 0.02 300)",
  lust: "oklch(0.80 0.16 5)",
  gluttony: "oklch(0.83 0.14 66)",
  sloth: "oklch(0.86 0.09 235)",
};

/** Light the bars throw on the card behind them. */
export const SIN_BAR_GLOW: Record<SinName, string> = {
  wrath: "oklch(0.62 0.22 35 / 0.38)",
  greed: "oklch(0.75 0.15 85 / 0.24)",
  envy: "oklch(0.70 0.20 125 / 0.22)",
  pride: "oklch(0.85 0.05 300 / 0.22)",
  lust: "oklch(0.58 0.22 10 / 0.32)",
  gluttony: "oklch(0.62 0.16 60 / 0.28)",
  sloth: "oklch(0.65 0.12 240 / 0.28)",
};

interface SinBarProps {
  sin: SinName;
  w: number;
  h: number;
  /** Which bar this is: every other one is mirrored, so neighbours differ. */
  seed: number;
  /** The chart's highest, last bar: it lights the card and sheds embers. */
  peak: boolean;
}

export default function SinBar({ sin, w, h, seed, peak }: SinBarProps) {
  const { stage, artHeight } = sinBarArt(sin, w, h);
  const glow = url(sin, `${stage}-glow`);
  return (
    <div className="relative" style={{ width: w, height: h }} aria-hidden data-sin-bar={sin}>
      {peak && (
        // Light around the tip, kept above the ground.
        <div
          className="sb-halo absolute"
          style={{ left: -w * 0.7, right: -w * 0.7, top: -w * 0.55, height: Math.min(w * 1.9, h + w * 0.55), background: `radial-gradient(ellipse 50% 50% at 50% 45%, ${SIN_BAR_TEXT[sin]}, transparent)` }}
        />
      )}
      <div className="absolute inset-0 overflow-hidden" style={seed % 2 ? { transform: "scaleX(-1)" } : undefined}>
        <img src={url(sin, stage)} alt="" draggable={false} className="absolute left-0 top-0 max-w-none" style={{ width: w, height: artHeight }} />
        <img src={glow} alt="" draggable={false} className="sb-burn absolute left-0 top-0 max-w-none" style={{ width: w, height: artHeight }} />
      </div>
      {peak && (
        <div className="sb-embers absolute inset-x-0 top-0" style={{ color: SIN_BAR_TEXT[sin] }}>
          <i /><i /><i />
        </div>
      )}
    </div>
  );
}
