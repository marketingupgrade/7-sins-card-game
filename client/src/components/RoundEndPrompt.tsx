/**
 * RoundEndPrompt — the pause between rites.
 *
 * Two facts per player: what this rite did to their HP, and what is already
 * compounding on them for the next ones. The bars share one scale, so the
 * tallest on the list is whoever is in the most trouble.
 */
import { memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { ActiveEffect, PlayerState, SinType } from "@shared/gameTypes";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import { forecastActive } from "@/lib/compound";
import CompoundBars from "./CompoundBars";

const STEPS = 4;

interface RoundEndPromptProps {
  isOpen: boolean;
  /** The rite that just resolved (the game may already be on the next one). */
  resolvedRound: number;
  onViewBattleLog: () => void;
  onContinue: () => void;
  /** Players as they were before the rite resolved. */
  preResolutionPlayers: readonly PlayerState[];
  /** Players now. */
  players: readonly PlayerState[];
  /** Everything still ticking. */
  effects: readonly ActiveEffect[];
  currentPlayerId?: string;
}

const RoundEndPrompt = memo(function RoundEndPrompt({
  isOpen,
  resolvedRound,
  onViewBattleLog,
  onContinue,
  preResolutionPlayers,
  players,
  effects,
  currentPlayerId,
}: RoundEndPromptProps) {
  const rows = players
    .map((player) => ({
      player,
      delta: player.currentHp - (preResolutionPlayers.find((p) => p.id === player.id)?.currentHp ?? player.currentHp),
      next: forecastActive(effects, player.gamePlayerId, STEPS).map((s) => s.net),
    }))
    // You first, then whoever lost the most.
    .sort((a, b) => Number(b.player.id === currentPlayerId) - Number(a.player.id === currentPlayerId) || a.delta - b.delta);
  const scaleMax = Math.max(1, ...rows.flatMap((r) => r.next.map(Math.abs)));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-x-0 top-12 bottom-0 z-50 flex items-center justify-center p-4"
          style={{ background: "oklch(0.05 0.02 280 / 0.8)" }}
        >
          <motion.div
            role="dialog"
            aria-label={`Rite ${resolvedRound} is over`}
            data-round-end
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[420px] max-h-full flex flex-col rounded-xl p-4"
            style={{ background: "oklch(0.10 0.012 40 / 0.97)", border: "1.5px solid oklch(0.75 0.12 70 / 0.45)" }}
          >
            <div className="shrink-0 flex items-baseline justify-between pb-2" style={{ fontFamily: "var(--font-heading)" }}>
              <h3 className="text-lg font-black text-candle">Rite {resolvedRound} is over</h3>
              <span className="text-[11px] font-bold text-foreground/50">Next rites</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto">
              {rows.map(({ player, delta, next }) => {
                const sin = (player.chosenSin || "wrath") as SinType;
                const hp = player.maxHp > 0 ? Math.max(0, Math.min(1, player.currentHp / player.maxHp)) : 0;
                return (
                  <div
                    key={player.id}
                    className={`flex items-center gap-3 py-2 border-t border-white/[0.07] ${player.isAlive ? "" : "opacity-50"}`}
                    style={{ fontFamily: "var(--font-heading)" }}
                  >
                    <img
                      src={FACTION_PORTRAITS[sin]}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                      style={{ border: `2px solid ${getSinCssVar(sin)}` }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-foreground truncate leading-tight">
                        {player.username}
                      </p>
                      <p className="flex items-baseline gap-1.5 leading-tight tabular-nums">
                        <span className="text-base font-black text-foreground">{player.isAlive ? player.currentHp : "Fallen"}</span>
                        {delta !== 0 && (
                          <span className="text-sm font-black" style={{ color: delta < 0 ? "oklch(0.74 0.19 25)" : "oklch(0.80 0.16 150)" }}>
                            {delta < 0 ? "−" : "+"}{Math.abs(delta)}
                          </span>
                        )}
                      </p>
                      <div className="h-1.5 mt-1 rounded-full overflow-hidden bg-white/[0.07]">
                        <div
                          className={`h-full w-full origin-left ${hp > 0.6 ? "bg-green-500" : hp > 0.3 ? "bg-yellow-500" : "bg-red-500"}`}
                          style={{ transform: `scaleX(${hp})` }}
                        />
                      </div>
                    </div>
                    {player.isAlive && (
                      <CompoundBars values={next} signed size="sm" height={26} colWidth={30} barWidth={22} scaleMax={scaleMax} className="shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="shrink-0 flex gap-2 pt-3" style={{ fontFamily: "var(--font-heading)" }}>
              <button
                onClick={onViewBattleLog}
                className="flex-1 rounded-lg border border-white/15 py-2.5 text-sm font-bold text-foreground/75 hover:text-foreground active:bg-white/5"
              >
                Battle log
              </button>
              <button
                onClick={onContinue}
                className="flex-1 rounded-lg py-2.5 text-sm font-black uppercase tracking-wider hover:brightness-110 active:brightness-90"
                style={{ background: "linear-gradient(135deg, oklch(0.75 0.15 85), oklch(0.65 0.18 70))", color: "oklch(0.10 0.02 70)" }}
              >
                Continue
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

export default RoundEndPrompt;
