/**
 * EffectRune — what something does, as a label that glows in the colour of
 * the sin behind it.
 *
 * The one mark for "this is an effect": on a card, on the fighter it lands
 * on, on Sacrifice / Vow / Pact, and in the tally. A name on its own
 * ("Sacrifice") says nothing; the rune next to it ("Gain corruption") does.
 *
 * The light is painted once. When `live`, only the opacity of a blurred twin
 * moves, at the pace of the sin (index.css, "effect runes"): wrath flickers,
 * lust beats, sloth breathes.
 */
import { memo } from "react";
import { motion } from "framer-motion";
import type { SinName } from "@/lib/sinColors";
import Icon, { type IconName } from "./Icon";

/** core: the letters. glow: the light around them. */
export const RUNE: Record<SinName, { core: string; glow: string }> = {
  wrath: { core: "oklch(0.82 0.14 40)", glow: "oklch(0.62 0.25 28)" },
  greed: { core: "oklch(0.91 0.13 92)", glow: "oklch(0.74 0.17 80)" },
  envy: { core: "oklch(0.89 0.16 148)", glow: "oklch(0.68 0.21 150)" },
  pride: { core: "oklch(0.97 0.01 300)", glow: "oklch(0.78 0.11 300)" },
  lust: { core: "oklch(0.84 0.13 350)", glow: "oklch(0.64 0.26 352)" },
  gluttony: { core: "oklch(0.86 0.13 68)", glow: "oklch(0.64 0.17 52)" },
  sloth: { core: "oklch(0.86 0.09 285)", glow: "oklch(0.6 0.2 285)" },
};
export const runeOf = (sin?: string | null) => RUNE[(sin ?? "wrath") as SinName] ?? RUNE.wrath;

type RuneSize = "xs" | "sm" | "md" | "lg" | "xl";
const TEXT: Record<RuneSize, string> = {
  xs: "text-[11px]",
  sm: "text-[13px]",
  md: "text-[18px]",
  lg: "text-[23px]",
  xl: "text-[clamp(26px,8.4vw,44px)]",
};

interface EffectRuneProps {
  sin?: string | null;
  children: string;
  /** The glyph of this effect or action, before the words. */
  icon?: IconName;
  size?: RuneSize;
  /** The light moves. Keep it to the few things in focus. */
  live?: boolean;
  /** A lit plate with ruled ends behind the words. */
  plate?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const EffectRune = memo(function EffectRune({ sin, children, icon, size = "sm", live, plate, className = "", style }: EffectRuneProps) {
  const { core, glow } = runeOf(sin);
  const big = size === "lg" || size === "xl";
  const spread = big ? 16 : size === "md" ? 11 : 7;
  return (
    <span
      className={`er relative inline-flex items-center justify-center max-w-full font-black leading-[1.15] ${TEXT[size]} ${plate ? "px-[1.1em] py-[0.28em]" : ""} ${className}`}
      style={{ fontFamily: "var(--font-heading)", color: core, ...style }}
      data-rune={sin ?? "wrath"}
      data-live={live || undefined}
    >
      {plate && (
        <span aria-hidden className="absolute inset-0">
          <span className="absolute inset-0" style={{ background: `radial-gradient(ellipse 50% 60% at 50% 50%, color-mix(in oklch, ${glow} 46%, transparent), transparent)` }} />
          <span className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${core}, transparent)` }} />
          <span className="absolute inset-x-0 bottom-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${core}, transparent)` }} />
          <span className="er-gem absolute left-1/2 top-0" style={{ background: core, boxShadow: `0 0 8px 1px ${glow}` }} />
          <span className="er-gem absolute left-1/2 top-full" style={{ background: core, boxShadow: `0 0 8px 1px ${glow}` }} />
        </span>
      )}
      <span aria-hidden className="er-burn absolute inset-0 flex items-center justify-center pointer-events-none select-none" style={{ color: glow, filter: `blur(${big ? 7 : 4}px)` }}>
        {icon && <Icon name={icon} size="1.25em" className="mr-[0.3em] opacity-80" />}
        <span className="truncate" style={{ overflow: "visible" }}>{children}</span>
      </span>
      {icon && <Icon name={icon} size="1.25em" className="relative mr-[0.3em]" />}
      <span className="relative min-w-0 truncate" style={{ overflow: "visible", textShadow: `0 0 1px ${core}, 0 0 ${spread}px ${glow}, 0 1px 2px oklch(0 0 0 / 0.9)` }}>
        {children}
      </span>
    </span>
  );
});

export interface RuneBurstData {
  id: number;
  sin?: string | null;
  /** What was gained: "Gain corruption". */
  word: string;
  /** Where it came from: "Vow sworn". */
  from: string;
  icon?: IconName;
}

/** The rune across the board for a moment, when a choice is made or a pact is struck. */
export function RuneBurst({ burst }: { burst: RuneBurstData | null }) {
  if (!burst) return null;
  const { glow } = runeOf(burst.sin);
  return (
    <motion.div
      key={burst.id}
      className="fixed inset-x-0 top-[34%] z-[150] pointer-events-none flex flex-col items-center px-3"
      initial={{ opacity: 0, scale: 1.35 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [1.35, 1, 1, 1.03] }}
      transition={{ duration: 1.9, times: [0, 0.12, 0.78, 1], ease: "easeOut" }}
      role="status"
      data-rune-burst={burst.word}
    >
      <span aria-hidden className="absolute inset-x-0 -inset-y-20" style={{ background: `radial-gradient(ellipse 60% 50% at 50% 50%, oklch(0.06 0.01 40 / 0.92), color-mix(in oklch, ${glow} 16%, transparent) 60%, transparent)` }} />
      {burst.icon && (
        <span className="relative mb-1" style={{ color: runeOf(burst.sin).core }}>
          <Icon name={burst.icon} size={104} glow={glow} />
        </span>
      )}
      <span className="relative mb-2.5 text-[15px] font-bold text-foreground/85" style={{ fontFamily: "var(--font-heading)" }}>{burst.from}</span>
      <EffectRune sin={burst.sin} size="xl" plate live className="text-center">{burst.word}</EffectRune>
    </motion.div>
  );
}

export default EffectRune;
