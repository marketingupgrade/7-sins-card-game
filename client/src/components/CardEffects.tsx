/**
 * CardEffects — everything a card does, each effect as a plain sentence
 * with its bars. Used by the full card in a game and in the deck builder.
 */
import type { CardDefinition } from "@shared/gameTypes";
import { effectTicks } from "@/lib/compound";
import { effectRune, effectSentence, orderedEffects } from "@/lib/cardText";
import { EFFECT_META } from "@/lib/effectMeta";
import CompoundBars from "./CompoundBars";
import EffectRune from "./EffectRune";

const PATTERN_NOTE: Record<string, string> = {
  standard: "Steady: grows 1, 1, 2, 3, 5.",
  aggressive: "Volatile: doubles every tick.",
  slowburn: "Patient: flat at first, then grows.",
};

export default function CardEffects({ card }: { card: CardDefinition }) {
  return (
    <>
      <div className="space-y-2.5">
        {orderedEffects(card).map((effect, i) => {
          const meta = EFFECT_META[effect.type];
          const lead = i === 0;
          return (
            <div key={i} className="rounded-lg px-3 py-2" style={{ background: "oklch(1 0 0 / 0.04)" }}>
              <EffectRune sin={card.sin} icon={effect.type} live={lead} className={lead ? "!text-[19px]" : "!text-[15px]"}>{effectRune(effect, card.compoundPattern)}</EffectRune>
              <p className="text-sm leading-snug text-foreground/80">{effectSentence(effect, card.compoundPattern)}</p>
              {effect.duration > 1 && !effect.type.endsWith("_block") && (
                <CompoundBars
                  values={effectTicks(effect, card.compoundPattern)}
                  tone={meta.tone}
                  sin={card.sin}
                  size="md"
                  live={lead}
                  height={lead ? 60 : 30}
                  colWidth={lead ? 44 : 34}
                  barWidth={lead ? 34 : 24}
                  className="mt-1.5"
                />
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2.5 text-xs leading-snug text-foreground/65">
        One bar per tick. The first two land the rite you play it, then one at the end of each rite after.{" "}
        {PATTERN_NOTE[card.compoundPattern] ?? ""}
      </p>
    </>
  );
}
