/**
 * MobileCardZoom — the full card, as a bottom sheet on a phone.
 *
 * The same face as the card in hand, with room to read: every effect by
 * name, who it lands on, and its ticks as bars. One primary action (play
 * it / take it back), a plain reason when it can't be played, and a close
 * button within thumb reach. Drag the sheet down or tap outside to close.
 */

import { memo, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks, leadEffect } from "@/lib/compound";
import { EFFECT_META, TARGET_NOTE } from "@/lib/effectMeta";
import CompoundBars, { toneColor } from "./CompoundBars";

interface MobileCardZoomProps {
  card: CardDefinition | null;
  /** It is your move (selection phase, not sealed). */
  isMyTurn: boolean;
  /** The card is already in this rite's selection. */
  isSelected: boolean;
  /** Corruption left after the current selection. */
  energyLeft: number;
  /** Add to / remove from the selection. */
  onToggle: () => void;
  onClose: () => void;
  /** The card can be given to the void (once per rite, while picking). */
  canOffer?: boolean;
  /** This card is the one already offered this rite. */
  isOffered?: boolean;
  onOffer?: () => void;
}

const PATTERN_NOTE: Record<string, string> = {
  standard: "Steady: grows 1, 1, 2, 3, 5.",
  aggressive: "Volatile: doubles every tick.",
  slowburn: "Patient: flat at first, then grows.",
};

export const MobileCardZoom = memo(function MobileCardZoom({
  card,
  isMyTurn,
  isSelected,
  energyLeft,
  onToggle,
  onClose,
  canOffer = false,
  isOffered = false,
  onOffer,
}: MobileCardZoomProps) {
  const [artFailed, setArtFailed] = useState(false);
  if (!card) return null;

  const sinColor = getSinCssVar(card.sin);
  const artUrl = (artFailed ? undefined : CARD_ART_URLS[card.id]) ?? FACTION_PORTRAITS[card.sin];
  const canAfford = isSelected || energyLeft >= card.cost;
  const canPlay = isMyTurn && canAfford;
  const blocked = !isMyTurn
    ? "You can play cards again next rite."
    : !canAfford
      ? `Costs ${card.cost} corruption. You can spend ${energyLeft} more this rite.`
      : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[200] flex items-end justify-center"
      onClick={onClose}
      data-card-sheet={card.id}
    >
      <div className="absolute inset-0" style={{ background: "oklch(0.05 0.01 280 / 0.7)" }} />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={card.name}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 90 || info.velocity.y > 600) onClose();
        }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[480px] max-h-[86dvh] flex flex-col rounded-t-2xl"
        style={{
          background: "oklch(0.11 0.015 40)",
          borderTop: `2px solid ${sinColor}`,
          boxShadow: "0 -16px 48px oklch(0 0 0 / 0.6)",
          paddingBottom: "max(12px, env(safe-area-inset-bottom))",
        }}
      >
        {/* Grab handle + close */}
        <div className="shrink-0 relative flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full" style={{ background: "oklch(1 0 0 / 0.2)" }} />
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute right-2 top-1.5 w-11 h-11 flex items-center justify-center rounded-full text-foreground/70 active:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-3">
          {/* Who the card is */}
          <div className="flex items-center gap-3 pr-10">
            <div
              className="relative w-[72px] h-[72px] shrink-0 rounded-lg overflow-hidden"
              style={{ border: `1.5px solid ${sinColor}`, background: "oklch(0.08 0.01 40)" }}
            >
              {artUrl ? (
                <img src={artUrl} alt="" className="absolute inset-0 w-full h-full object-cover" onError={() => setArtFailed(true)} />
              ) : (
                <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 40%, color-mix(in oklch, ${sinColor} 40%, transparent), transparent 75%)` }} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl font-black leading-tight text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
                {card.name}
              </h3>
              <p className="mt-0.5 text-[11px] font-bold uppercase tracking-[0.1em]" style={{ fontFamily: "var(--font-heading)" }}>
                <span style={{ color: sinColor }}>{card.sin}</span>
                <span className="text-foreground/40"> · {card.tier}</span>
                {card.skipQueue && <span className="text-amber-300"> · lands first</span>}
              </p>
              <p className="mt-1 text-sm text-foreground/75">
                Costs <b className="text-foreground">{card.cost}</b> corruption
              </p>
            </div>
          </div>

          {/* What it does, tick by tick */}
          <div className="mt-3 space-y-2.5">
            {card.effects.map((effect, i) => {
              const meta = EFFECT_META[effect.type];
              const note = TARGET_NOTE[effect.targetMode];
              return (
                <div key={i} className="rounded-lg px-3 py-2" style={{ background: "oklch(1 0 0 / 0.04)" }}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-black uppercase tracking-[0.08em]" style={{ fontFamily: "var(--font-heading)", color: toneColor(meta.tone) }}>
                      {meta.name}
                    </span>
                    <span className="text-[11px] text-foreground/50">on {note ?? "one foe"}</span>
                  </div>
                  <p className="text-xs leading-snug text-foreground/55">{meta.hint}</p>
                  <CompoundBars
                    values={effectTicks(effect, card.compoundPattern)}
                    tone={meta.tone}
                    sin={card.sin}
                    size="md"
                    live={effect === leadEffect(card)}
                    height={effect === leadEffect(card) ? 60 : 30}
                    colWidth={effect === leadEffect(card) ? 44 : 34}
                    barWidth={effect === leadEffect(card) ? 34 : 24}
                    className="mt-1.5"
                  />
                </div>
              );
            })}
          </div>

          <p className="mt-2.5 text-xs leading-snug text-foreground/55">
            One bar per tick. The first two land the rite you play it, then one at the end of each rite after.{" "}
            {PATTERN_NOTE[card.compoundPattern] ?? ""}
          </p>
          {card.description && <p className="mt-2 text-xs italic leading-snug text-foreground/35">{card.description}</p>}
        </div>

        {/* What you can do with it */}
        <div className="shrink-0 px-4 pt-2 space-y-2" style={{ borderTop: "1px solid oklch(1 0 0 / 0.08)" }}>
          {blocked && (
            <p className="text-sm text-center" style={{ color: "oklch(0.8 0.14 60)" }} data-card-blocked>
              {blocked}
            </p>
          )}
          <div className="flex gap-2">
            {canPlay ? (
              <button
                onClick={onToggle}
                className="flex-1 h-12 rounded-lg text-base font-black uppercase tracking-wider"
                style={{
                  fontFamily: "var(--font-heading)",
                  background: isSelected ? "transparent" : "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))",
                  border: isSelected ? "1.5px solid oklch(0.8 0.14 85 / 0.6)" : "none",
                  color: isSelected ? "oklch(0.85 0.12 85)" : "oklch(0.10 0.02 70)",
                }}
              >
                {isSelected ? "Take it back" : "Play this card"}
              </button>
            ) : (
              <button
                onClick={onClose}
                className="flex-1 h-12 rounded-lg text-base font-bold uppercase tracking-wider border border-white/15 text-foreground/80"
                style={{ fontFamily: "var(--font-heading)" }}
              >
                Close
              </button>
            )}
            {canOffer && onOffer && !isSelected && (
              <button
                onClick={onOffer}
                className="px-4 h-12 rounded-lg text-sm font-bold uppercase tracking-wide"
                style={{
                  fontFamily: "var(--font-heading)",
                  border: "1.5px solid oklch(0.55 0.2 300 / 0.6)",
                  color: "oklch(0.75 0.16 300)",
                }}
                data-card-offer
                title="Give this card to the void. Once per rite."
              >
                {isOffered ? "Change" : "Offer"}
              </button>
            )}
          </div>
          {canOffer && onOffer && !isSelected && (
            <p className="text-[11px] text-center text-foreground/40">
              Offer gives the card to the void for good: for corruption, to cut a curse on you, or to feed one of yours. Once per rite.
            </p>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
});

export default MobileCardZoom;
