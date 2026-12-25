/**
 * MobileCardZoom — the full card, on a phone.
 *
 * A bottom sheet (thumb reach) with the art, the cost, and every effect as
 * bars. Same order and same chart as the thumbnail it opened from, with
 * room to say in words what each effect does. Swipe down or tap outside to
 * close.
 */
import { motion } from "framer-motion";
import { memo, useState } from "react";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks } from "@/lib/compound";
import { TARGET_NOTE } from "@/lib/effectMeta";
import EffectTicks from "./EffectTicks";

interface MobileCardZoomProps {
  card: CardDefinition | null;
  /** The player can act right now (their turn, not sealed). */
  isPlayable: boolean;
  /** Already picked for this rite: the main button takes it back. */
  isSelected: boolean;
  canAfford: boolean;
  /** Pick the card, or take it back if it is already picked. */
  onPlay: () => void;
  onClose: () => void;
  /** Banishing is available (selection phase, not used this rite). */
  canConsume?: boolean;
  onConsume?: () => void;
}

export const MobileCardZoom = memo(function MobileCardZoom({
  card,
  isPlayable,
  isSelected,
  canAfford,
  onPlay,
  onClose,
  canConsume = false,
  onConsume,
}: MobileCardZoomProps) {
  const [failedArt, setFailedArt] = useState<string>();
  if (!card) return null;

  const sinColor = getSinCssVar(card.sin);
  const artUrl = failedArt === card.id ? undefined : CARD_ART_URLS[card.id];
  const canPress = isSelected || canAfford;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[200] flex items-end justify-center"
      style={{ background: "oklch(0.06 0.01 280 / 0.85)", backdropFilter: "blur(8px)" }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-label={card.name}
        data-card-zoom
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => { if (info.offset.y > 100) onClose(); }}
        transition={{ type: "spring", damping: 30, stiffness: 350 }}
        className="relative w-full max-w-[420px] max-h-[94dvh] flex flex-col rounded-t-2xl overflow-hidden"
        style={{ background: "oklch(0.10 0.015 40)", borderTop: `2px solid ${sinColor}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative shrink-0 h-[clamp(88px,26dvh,220px)]">
          {artUrl ? (
            <img
              src={artUrl}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover"
              onError={() => setFailedArt(card.id)}
            />
          ) : (
            <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in oklch, ${sinColor} 30%, transparent), transparent 70%)` }} />
          )}
          <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 35%, oklch(0.10 0.015 40) 100%)" }} />
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-white/40" />
          <div
            className="absolute top-3 left-3 w-10 h-10 rounded-full flex items-center justify-center text-lg font-black"
            style={{
              fontFamily: "var(--font-heading)",
              background: "oklch(0.08 0.01 30 / 0.85)",
              border: `2px solid ${canPress ? sinColor : "oklch(0.6 0.2 25)"}`,
              color: canPress ? "oklch(0.95 0.02 80)" : "oklch(0.7 0.18 25)",
            }}
          >
            {card.cost}
          </div>
          <h3 className="absolute inset-x-4 bottom-1 text-2xl font-black leading-tight text-foreground" style={{ fontFamily: "var(--font-heading)" }}>
            {card.name}
          </h3>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-1 space-y-3.5">
          {card.effects.map((eff, i) => (
            <EffectTicks
              key={i}
              type={eff.type}
              values={effectTicks(eff, card.compoundPattern)}
              note={TARGET_NOTE[eff.targetMode]}
              showHint
              columns={Math.max(...card.effects.map((e) => e.duration))}
            />
          ))}
        </div>

        <div className="shrink-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          {isPlayable && (
            <button
              className="w-full rounded-lg py-3 text-base font-black uppercase tracking-wider active:brightness-90 disabled:opacity-60"
              style={{
                fontFamily: "var(--font-heading)",
                background: canPress && !isSelected ? "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))" : "oklch(0.24 0.02 60)",
                color: canPress && !isSelected ? "oklch(0.10 0.02 70)" : "oklch(0.85 0.03 80)",
              }}
              onClick={onPlay}
              disabled={!canPress}
            >
              {isSelected ? "Take back" : canAfford ? "Unleash" : "Not enough corruption"}
            </button>
          )}
          {/* A picked card has to be taken back before it can be banished. */}
          {canConsume && onConsume && !isSelected && (
            <button
              className="w-full mt-2 rounded-lg border border-white/15 py-2.5 text-sm font-bold text-foreground/75 active:bg-white/5"
              style={{ fontFamily: "var(--font-heading)" }}
              onClick={onConsume}
            >
              Banish to the void <span className="text-foreground/50">· +1 corruption</span>
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
});

export default MobileCardZoom;
