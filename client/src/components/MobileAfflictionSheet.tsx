/**
 * MobileAfflictionSheet — what is behind a player's forecast, on a phone.
 *
 * Wraps the forecast bars on a player's bar. Tap them and a bottom sheet
 * lists every effect still ticking on that player: its name, the card it
 * came from, and the ticks that have yet to land.
 */
import { motion, AnimatePresence } from "framer-motion";
import { memo, useState, type ReactNode } from "react";
import type { ActiveEffect, PlayerState } from "@shared/gameTypes";
import { CARD_MAP } from "@shared/cardData";
import { remainingTicks } from "@/lib/compound";
import EffectTicks from "./EffectTicks";

interface MobileAfflictionSheetProps {
  player: PlayerState;
  /** Effects on this player. */
  activeEffects: readonly ActiveEffect[];
  /** The trigger. Not tappable when there is nothing to list. */
  children: ReactNode;
}

export const MobileAfflictionSheet = memo(function MobileAfflictionSheet({
  player,
  activeEffects,
  children,
}: MobileAfflictionSheetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rows = activeEffects
    .map((e) => ({ effect: e, ticks: remainingTicks(e) }))
    .filter((r) => r.ticks.length > 0);

  if (rows.length === 0) return <>{children}</>;

  const columns = Math.max(...rows.map((r) => r.ticks.length));

  return (
    <>
      <button onClick={() => setIsOpen(true)} aria-label={`Effects on ${player.username}`} className="block shrink-0">
        {children}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="affliction-sheet"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-end justify-center bg-black/60"
            onClick={() => setIsOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-label={`Effects on ${player.username}`}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 400 }}
              className="relative w-full max-w-md max-h-[80dvh] flex flex-col rounded-t-2xl border-t border-white/10"
              style={{ background: "oklch(0.10 0.015 40)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="shrink-0 px-4 pt-4 pb-3 text-sm font-bold text-foreground/70" style={{ fontFamily: "var(--font-heading)" }}>
                Still ticking on {player.username}
              </p>
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-6 space-y-3">
                {rows.map(({ effect, ticks }) => (
                  <EffectTicks key={effect.id} type={effect.effectType} values={ticks} note={CARD_MAP[effect.cardId]?.name} columns={columns} />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

export default MobileAfflictionSheet;
