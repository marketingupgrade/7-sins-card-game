/**
 * MobileCardThumbnail — the card in your hand, on a phone.
 *
 * Same idea as GameCard at thumb size: art, cost, name, and the lead
 * effect's ticks as bars. Its width is set by the hand, so five cards are
 * all in view. Tap picks it (or takes it back) and the line above the hand
 * says what it does; holding it opens the full card (MobileCardZoom).
 */

import { motion } from "framer-motion";
import { memo, useEffect, useRef, useState } from "react";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks, leadEffect } from "@/lib/compound";
import { effectRune } from "@/lib/cardText";
import { EFFECT_META } from "@/lib/effectMeta";
import CompoundBars from "./CompoundBars";
import EffectRune, { runeOf } from "./EffectRune";
import Icon from "./Icon";

/** Average width of a letter in the label's typeface, in ems. */
const LABEL_EM = 0.69;

/** The label on one line if it stays readable, else on two. Never cut. */
function fitLabel(text: string, room: number): { lines: string[]; size: number } {
  const sizeFor = (chars: number) => room / (chars * LABEL_EM);
  if (sizeFor(text.length) >= 8) return { lines: [text], size: Math.min(12, sizeFor(text.length)) };
  const words = text.split(" ");
  let best = [text];
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (Math.max(...lines.map((l) => l.length)) < Math.max(...best.map((l) => l.length))) best = lines;
  }
  return { lines: best, size: Math.min(10.5, sizeFor(Math.max(...best.map((l) => l.length)))) };
}

interface MobileCardThumbnailProps {
  card: CardDefinition;
  isPlayable: boolean;
  isSelected: boolean;
  canAfford: boolean;
  onClick: () => void;
  /** Held down: open the full card. */
  onHold?: () => void;
  width: number;
  height: number;
}

export const MobileCardThumbnail = memo(function MobileCardThumbnail({
  card,
  isSelected,
  canAfford,
  onClick,
  onHold,
  width,
  height,
}: MobileCardThumbnailProps) {
  const sinColor = getSinCssVar(card.sin);
  const [artFailed, setArtFailed] = useState(false);
  const artUrl = (artFailed ? undefined : CARD_ART_URLS[card.id]) ?? FACTION_PORTRAITS[card.sin];
  const lead = leadEffect(card);
  const ticks = lead ? effectTicks(lead, card.compoundPattern) : [];
  const label = lead ? fitLabel(effectRune(lead, card.compoundPattern), width - 6) : null;
  const longestWord = Math.max(...card.name.split(/[\s-]/).map((w) => w.length));
  // The picture gives way first; the name and the bars keep their room.
  const barHeight = height >= 150 ? 38 : height >= 136 ? 32 : 24;
  const artHeight = height - barHeight - 74;

  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const release = () => clearTimeout(hold.current);
  useEffect(() => release, []);

  return (
    <motion.button
      data-mobile-card={card.id}
      whileTap={{ scale: 0.94 }}
      animate={isSelected ? { y: -8, scale: 1.04 } : { y: 0, scale: 1 }}
      onPointerDown={() => {
        held.current = false;
        if (onHold) hold.current = setTimeout(() => { held.current = true; onHold(); }, 420);
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (!held.current) onClick(); }}
      aria-pressed={isSelected}
      className={`relative rounded-lg overflow-hidden flex-shrink-0 touch-manipulation flex flex-col text-left ${
        !canAfford && !isSelected ? "opacity-45" : ""
      }`}
      style={{
        width,
        height,
        border: `${isSelected ? 2 : 1}px solid ${isSelected ? sinColor : "oklch(1 0 0 / 0.1)"}`,
        background: "oklch(0.10 0.015 40 / 0.96)",
        boxShadow: isSelected ? `0 0 12px color-mix(in oklch, ${sinColor} 45%, transparent)` : "none",
      }}
    >
      <div className="relative overflow-hidden shrink-0" style={{ height: artHeight }}>
        {artUrl ? (
          <img src={artUrl} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" onError={() => setArtFailed(true)} />
        ) : (
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in oklch, ${sinColor} 30%, transparent), transparent 70%)` }} />
        )}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 40%, oklch(0.10 0.015 40 / 0.96) 100%)" }} />
        <div
          className="absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black"
          style={{
            fontFamily: "var(--font-heading)",
            background: "oklch(0.08 0.01 30 / 0.85)",
            border: `1.5px solid ${canAfford ? sinColor : "oklch(0.6 0.2 25)"}`,
            color: canAfford ? "oklch(0.95 0.02 80)" : "oklch(0.7 0.18 25)",
          }}
        >
          {card.cost}
        </div>
        {lead && (
          <span className="absolute top-1 right-1" style={{ color: runeOf(card.sin).core }}>
            <Icon name={lead.type} size={24} glow={runeOf(card.sin).glow} />
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-1 pb-1">
        <h4 className="h-[27px] font-bold text-foreground leading-[12.5px] line-clamp-2 text-center" style={{ fontFamily: "var(--font-body)", letterSpacing: "-0.01em", fontSize: Math.min(13, (width - 10) / (longestWord * 0.5)) }}>
          {card.name}
        </h4>
        {lead && label && (
          <>
            {label.lines.map((line) => (
              <EffectRune key={line} sin={card.sin} live={isSelected} className={`self-center ${label.lines.length > 1 ? "h-[11px]" : "h-[14px]"}`} style={{ fontSize: label.size }}>
                {line}
              </EffectRune>
            ))}
            <CompoundBars
              values={ticks}
              tone={EFFECT_META[lead.type].tone}
              sin={card.sin}
              size="sm"
              live={isSelected}
              height={label.lines.length > 1 ? barHeight - 8 : barHeight}
              fit={width - 12}
              colWidth={24}
              barWidth={18}
              className="mt-auto mx-auto"
            />
          </>
        )}
      </div>
    </motion.button>
  );
});

export default MobileCardThumbnail;
