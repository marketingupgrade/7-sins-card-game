/**
 * DeckCardTile — one card in the deck builder's browser.
 *
 * Says what the card does without a tap: the lead effect's bars, then every
 * effect as a sentence. Tapping the card opens it in full; the button at the
 * foot adds or removes it.
 */
import { memo, useState } from "react";
import { Check, Plus } from "@/components/icons";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import { effectTicks } from "@/lib/compound";
import { effectSentence, orderedEffects } from "@/lib/cardText";
import { EFFECT_META } from "@/lib/effectMeta";
import CompoundBars, { toneColor } from "@/components/CompoundBars";

interface Props {
  card: CardDefinition;
  inDeck: boolean;
  /** The deck is full: nothing more can be added. */
  full: boolean;
  /** The role this card would fill in the chosen plan. */
  role?: string;
  onToggle: (id: string) => void;
  onOpen: (card: CardDefinition) => void;
}

const TIER_BORDER: Record<string, string> = {
  common: "oklch(1 0 0 / 0.1)",
  rare: "oklch(0.82 0.12 75 / 0.45)",
  epic: "oklch(0.8 0.18 80 / 0.7)",
};

const DeckCardTile = memo(function DeckCardTile({ card, inDeck, full, role, onToggle, onOpen }: Props) {
  const sin = getSinCssVar(card.sin);
  const [artFailed, setArtFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const art = (artFailed ? undefined : CARD_ART_URLS[card.id]) ?? FACTION_PORTRAITS[card.sin];
  const [lead, ...others] = orderedEffects(card);
  const ticks = lead ? effectTicks(lead, card.compoundPattern) : [];
  const blocked = full && !inDeck;

  return (
    <div
      data-deck-card={card.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`flex flex-col rounded-xl overflow-hidden ${blocked ? "opacity-50" : ""}`}
      style={{
        background: "oklch(0.10 0.015 40)",
        border: `1.5px solid ${inDeck ? sin : TIER_BORDER[card.tier]}`,
        boxShadow: inDeck ? `0 0 14px color-mix(in oklch, ${sin} 35%, transparent)` : undefined,
        // Sixty painted cards: the browser skips the ones off screen.
        contentVisibility: "auto",
        containIntrinsicSize: "auto 290px",
      }}
    >
      <button onClick={() => onOpen(card)} className="flex-1 flex flex-col text-left touch-manipulation" aria-label={`Read ${card.name}`}>
        <div className="relative w-full h-24 sm:h-28 overflow-hidden shrink-0">
          <img src={art} alt="" loading="lazy" onError={() => setArtFailed(true)} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: "50% 30%" }} />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent 35%, oklch(0.10 0.015 40) 100%)" }} />
          <span
            className="absolute top-1.5 left-1.5 w-8 h-8 rounded-full flex items-center justify-center text-base font-black"
            style={{ fontFamily: "var(--font-heading)", background: "oklch(0.08 0.01 30 / 0.85)", border: `2px solid ${sin}`, color: "oklch(0.95 0.02 80)" }}
            title={`Costs ${card.cost} corruption`}
          >
            {card.cost}
          </span>
          {card.skipQueue && (
            <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-black uppercase" style={{ fontFamily: "var(--font-heading)", background: "oklch(0.8 0.16 80)", color: "oklch(0.15 0.02 80)" }} title="Resolves before other cards">
              First
            </span>
          )}
          <h3 className="absolute left-2.5 right-2 bottom-0.5 text-[15px] font-black leading-tight text-foreground line-clamp-2" style={{ fontFamily: "var(--font-heading)", textShadow: "0 1px 4px #000" }}>
            {card.name}
          </h3>
        </div>

        <div className="flex-1 w-full px-2.5 pt-1.5 pb-2">
          {lead && (
            <>
              <span className="block text-[11px] font-black uppercase tracking-[0.1em]" style={{ fontFamily: "var(--font-heading)", color: toneColor(EFFECT_META[lead.type].tone) }}>
                {EFFECT_META[lead.type].name}
              </span>
              {!lead.type.endsWith("_block") && (
                <CompoundBars values={ticks} tone={EFFECT_META[lead.type].tone} sin={card.sin} size="sm" live={hovered} height={38} fit={132} colWidth={28} barWidth={22} className="my-1" />
              )}
              <p className="text-[13px] leading-snug text-foreground/85" style={{ fontFamily: "var(--font-body)" }}>
                {effectSentence(lead, card.compoundPattern)}
              </p>
              {others.map((e, i) => (
                <p key={i} className="mt-1 text-xs leading-snug text-foreground/75" style={{ fontFamily: "var(--font-body)" }}>
                  <b style={{ color: toneColor(EFFECT_META[e.type].tone) }}>{EFFECT_META[e.type].name}.</b> {effectSentence(e, card.compoundPattern)}
                </p>
              ))}
            </>
          )}
        </div>
      </button>

      {role && !inDeck && (
        <p className="px-2.5 pb-1.5 text-[11px] font-bold leading-tight" style={{ color: "oklch(0.86 0.12 85)" }}>
          Your plan needs: {role}
        </p>
      )}
      <button
        onClick={() => onToggle(card.id)}
        disabled={blocked}
        aria-pressed={inDeck}
        data-deck-toggle={card.id}
        className="h-10 shrink-0 flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wider touch-manipulation disabled:cursor-not-allowed"
        style={{
          fontFamily: "var(--font-heading)",
          background: inDeck ? sin : "oklch(1 0 0 / 0.06)",
          color: inDeck ? "oklch(0.12 0.02 40)" : "oklch(0.9 0.03 80)",
        }}
      >
        {inDeck ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        {inDeck ? "In deck" : full ? "Deck full" : "Add"}
      </button>
    </div>
  );
});

export default DeckCardTile;
