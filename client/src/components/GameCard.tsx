/**
 * GameCard — the card in your hand.
 *
 * Less is more: art, cost, name, and the one thing that matters about a
 * card in this game — how it compounds. The lead effect is drawn as bars,
 * one per rite, each with its number (CompoundBars, the same chart the
 * player panels use for what is already coming). Any other effects are one
 * quiet line each. Everything else (pattern names, tier labels, flavour
 * text, % of HP, timing hints) lives in the hover preview.
 *
 * Tier is the border; affordability is the dimming.
 */

import { motion } from "framer-motion";
import { memo, useState } from "react";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { soundEngine } from "@/lib/soundEngine";
import { effectTicks, leadEffect } from "@/lib/compound";
import { EFFECT_META, TARGET_NOTE } from "@/lib/effectMeta";
import CompoundBars, { toneColor } from "./CompoundBars";

interface GameCardProps {
  card: CardDefinition;
  isPlayable: boolean;
  isSelected: boolean;
  onClick: () => void;
  /** Player's current energy: cards costing more than this are dimmed */
  playerEnergy?: number;
}

const TIER_FRAME: Record<string, string> = {
  common: "border-white/10",
  rare: "border-candle/50 shadow-[0_0_10px_oklch(0.82_0.12_75/0.18)]",
  epic: "border-greed-glow/70 shadow-[0_0_16px_oklch(0.8_0.18_80/0.3)]",
};

/** The bars take whatever the card's other effects leave free. */
const BAR_HEIGHT = [84, 72, 56, 44] as const;

const GameCard = memo(function GameCard({ card, isPlayable, isSelected, onClick, playerEnergy }: GameCardProps) {
  const canAfford = playerEnergy === undefined || card.cost <= playerEnergy;
  const actuallyPlayable = isPlayable && canAfford;
  const sinVar = `var(--color-${card.sin})`;
  const [artFailed, setArtFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const art = artFailed ? undefined : CARD_ART_URLS[card.id];

  const lead = leadEffect(card);
  const leadTicks = lead ? effectTicks(lead, card.compoundPattern) : [];
  const leadTotal = leadTicks.reduce((a, b) => a + b, 0);
  const leadMeta = lead ? EFFECT_META[lead.type] : undefined;
  const others = card.effects.filter((e) => e !== lead);

  return (
    <motion.div
      whileTap={actuallyPlayable ? { scale: 0.97 } : {}}
      onMouseLeave={() => setHovered(false)}
      onMouseEnter={() => {
        setHovered(true);
        if (actuallyPlayable) {
          try { soundEngine.play("ui_hover"); } catch {}
        }
      }}
      onClick={actuallyPlayable ? onClick : undefined}
      className={`
        relative w-[200px] sm:w-[220px] h-[300px] sm:h-[340px] rounded-xl overflow-hidden select-none
        flex flex-col border-2 card-${card.sin}
        ${TIER_FRAME[card.tier] || TIER_FRAME.common}
        ${isSelected ? `glow-${card.sin}` : ""}
        ${!actuallyPlayable ? "opacity-40 cursor-not-allowed saturate-50" : "cursor-pointer"}
      `}
      style={isSelected ? { borderColor: sinVar } : undefined}
    >
      {/* ── Art: full bleed, name set into its lower edge ── */}
      <div className="relative h-[46%] shrink-0 overflow-hidden">
        {art ? (
          <img src={art} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" onError={() => setArtFailed(true)} />
        ) : (
          // No art for this card: the sin's own colour, nothing else.
          <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 50% 35%, color-mix(in oklch, ${sinVar} 30%, transparent), transparent 70%)` }} />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "linear-gradient(to bottom, transparent 45%, oklch(0.09 0.015 30 / 0.96) 100%)" }}
        />

        {/* Cost */}
        <div
          className="absolute top-2 left-2 w-9 h-9 rounded-full flex items-center justify-center text-lg font-black"
          style={{
            fontFamily: "var(--font-heading)",
            background: "oklch(0.08 0.01 30 / 0.85)",
            border: `2px solid ${canAfford ? sinVar : "oklch(0.6 0.2 25)"}`,
            color: canAfford ? "oklch(0.95 0.02 80)" : "oklch(0.7 0.18 25)",
          }}
          title={`Costs ${card.cost} corruption`}
        >
          {card.cost}
        </div>

        {card.skipQueue && (
          <div
            className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider"
            style={{ fontFamily: "var(--font-heading)", background: "oklch(0.8 0.16 80)", color: "oklch(0.15 0.02 80)" }}
            title="Priority: resolves before other cards"
          >
            First
          </div>
        )}

        <h4
          className="absolute left-3 right-3 bottom-1.5 text-lg sm:text-xl font-black text-foreground leading-tight truncate"
          style={{ fontFamily: "var(--font-heading)", textShadow: "0 1px 4px rgba(0,0,0,0.9)" }}
        >
          {card.name}
        </h4>
      </div>

      {/* ── The compound: lead effect, tick by tick ── */}
      <div className="flex-1 min-h-0 flex flex-col px-3 pt-2 pb-2.5">
        {lead && leadMeta && (
          <>
            <div className="flex items-baseline justify-between gap-2" style={{ fontFamily: "var(--font-heading)" }}>
              <span className="text-[13px] font-black uppercase tracking-[0.12em] truncate" style={{ color: toneColor(leadMeta.tone) }}>
                {leadMeta.name}
                {TARGET_NOTE[lead.targetMode] && (
                  <span className="ml-1.5 font-bold normal-case tracking-normal text-foreground/45">
                    {TARGET_NOTE[lead.targetMode]}
                  </span>
                )}
              </span>
              {leadTicks.length > 1 && (
                <span className="text-[13px] font-bold tabular-nums text-foreground/55 shrink-0" title="Total over all rites">
                  = {leadTotal}
                </span>
              )}
            </div>
            <CompoundBars values={leadTicks} tone={leadMeta.tone} sin={card.sin} live={isSelected || hovered} size="lg" height={BAR_HEIGHT[Math.min(others.length, 3)]} fit={170} colWidth={44} barWidth={36} className="mt-1" />
          </>
        )}

        {others.length > 0 && (
          <div className="mt-auto pt-1.5 space-y-0.5" style={{ fontFamily: "var(--font-body)" }}>
            {others.map((e, i) => {
              const ticks = effectTicks(e, card.compoundPattern);
              const meta = EFFECT_META[e.type];
              return (
                <div key={i} className="flex items-baseline justify-between gap-2 text-sm leading-tight" title={meta.hint}>
                  <span className="text-foreground/70 truncate">
                    {meta.name}
                    {TARGET_NOTE[e.targetMode] && <span className="text-foreground/35"> · {TARGET_NOTE[e.targetMode]}</span>}
                  </span>
                  <span className="font-bold tabular-nums text-foreground/85 shrink-0">
                    {ticks.length > 1 ? `${ticks[0]} → ${ticks[ticks.length - 1]}` : ticks[0]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
});

export default GameCard;
