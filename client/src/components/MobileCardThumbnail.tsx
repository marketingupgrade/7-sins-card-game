/**
 * MobileCardThumbnail — the card in your hand, on a phone.
 *
 * Same idea as GameCard at thumb size: art, cost, name, and the lead
 * effect's ticks as bars. Tap plays it (or takes it back); the "i" in
 * the corner opens the full card (MobileCardZoom).
 */

import { motion } from "framer-motion";
import { memo, useState } from "react";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks, leadEffect } from "@/lib/compound";
import { EFFECT_META } from "@/lib/effectMeta";
import CompoundBars, { toneColor } from "./CompoundBars";

interface MobileCardThumbnailProps {
  card: CardDefinition;
  isPlayable: boolean;
  isSelected: boolean;
  canAfford: boolean;
  onClick: () => void;
  /** Open the full card. */
  onInfo?: () => void;
}

export const MobileCardThumbnail = memo(function MobileCardThumbnail({
  card,
  isSelected,
  canAfford,
  onClick,
  onInfo,
}: MobileCardThumbnailProps) {
  const sinColor = getSinCssVar(card.sin);
  const [artFailed, setArtFailed] = useState(false);
  const artUrl = (artFailed ? undefined : CARD_ART_URLS[card.id]) ?? FACTION_PORTRAITS[card.sin];
  const lead = leadEffect(card);
  const ticks = lead ? effectTicks(lead, card.compoundPattern) : [];
  const more = card.effects.length - 1;

  return (
    <div className="relative flex-shrink-0">
    <motion.button
      data-mobile-card={card.id}
      whileTap={{ scale: 0.94 }}
      animate={isSelected ? { y: -8, scale: 1.04 } : { y: 0, scale: 1 }}
      onClick={onClick}
      className={`relative rounded-lg overflow-hidden flex-shrink-0 touch-manipulation flex flex-col text-left ${
        !canAfford && !isSelected ? "opacity-45" : ""
      }`}
      style={{
        width: 100,
        height: 144,
        border: `${isSelected ? 2 : 1}px solid ${isSelected ? sinColor : "oklch(1 0 0 / 0.1)"}`,
        background: "oklch(0.10 0.015 40 / 0.96)",
        boxShadow: isSelected ? `0 0 12px color-mix(in oklch, ${sinColor} 45%, transparent)` : "none",
      }}
    >
      <div className="h-[56px] relative overflow-hidden shrink-0">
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
      </div>

      <div className="flex-1 min-h-0 flex flex-col px-1.5 pb-1.5">
        <h4 className="text-[11px] font-bold text-foreground leading-tight truncate" style={{ fontFamily: "var(--font-heading)" }}>
          {card.name}
        </h4>
        {lead && (
          <>
            <div className="flex items-baseline justify-between mt-0.5" style={{ fontFamily: "var(--font-heading)" }}>
              <span className="text-[8px] font-black uppercase tracking-[0.1em] truncate" style={{ color: toneColor(EFFECT_META[lead.type].tone) }}>
                {EFFECT_META[lead.type].name}
              </span>
              {more > 0 && <span className="text-[8px] font-bold text-foreground/35 shrink-0">+{more}</span>}
            </div>
            <CompoundBars
              values={ticks}
              tone={EFFECT_META[lead.type].tone}
              sin={card.sin}
              size="sm"
              live={isSelected}
              height={32}
              fit={85}
              colWidth={24}
              barWidth={18}
              className="mt-auto"
            />
          </>
        )}
      </div>
    </motion.button>
    {onInfo && (
      // A sibling, not a child: a button can't hold a button.
      <button
        onClick={onInfo}
        aria-label={`Read ${card.name}`}
        data-card-info={card.id}
        className="absolute top-0 right-0 w-9 h-9 flex items-start justify-end p-1 touch-manipulation"
        style={{ transform: isSelected ? "translateY(-8px)" : undefined, transition: "transform 150ms" }}
      >
        <span
          className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black italic"
          style={{ fontFamily: "Georgia, serif", background: "oklch(0.08 0.01 30 / 0.85)", border: "1px solid oklch(1 0 0 / 0.35)", color: "oklch(0.95 0.02 80)" }}
        >
          i
        </span>
      </button>
    )}
    </div>
  );
});

export default MobileCardThumbnail;
