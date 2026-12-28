/**
 * Cards in plain words.
 *
 * One sentence per effect, saying who it lands on and what it comes to in
 * total. The numbers follow the engine (client/src/lib/gameEngine.ts), not
 * the card's wording: if a rule changes there, change it here.
 */
import type { CardDefinition, CardEffect, CompoundPattern, EffectType, TargetMode } from "@shared/gameTypes";
import { effectTicks, leadEffect } from "./compound";

const WHO: Record<TargetMode, string> = {
  self: "you",
  single: "one foe",
  duo: "two foes",
  aoe: "every foe",
};

const WHOSE: Record<TargetMode, string> = {
  self: "your",
  single: "one foe's",
  duo: "two foes'",
  aoe: "every foe's",
};

const s = (n: number) => (n === 1 ? "" : "s");
const times = (n: number) => (n === 2 ? "twice" : `${n} times`);

/** What an effect adds up to once every tick has landed, on one target. */
export function effectTotal(effect: CardEffect, pattern: CompoundPattern): number {
  if (effect.type.endsWith("_block")) return effect.duration;
  if (effect.type === "affliction_transfer") return 1;
  return effectTicks(effect, pattern).reduce((a, b) => a + b, 0);
}

/** The effect as one plain sentence. */
export function effectSentence(effect: CardEffect, pattern: CompoundPattern): string {
  const n = effectTicks(effect, pattern).length;
  const total = effectTotal(effect, pattern);
  const who = WHO[effect.targetMode];
  const each = effect.targetMode === "aoe" || effect.targetMode === "duo" ? " each" : "";
  const spread = n > 1 ? ` over ${n} ticks` : "";
  switch (effect.type) {
    case "damage":
      return n > 1 ? `Hits ${who} ${times(n)}: ${total} damage${each}.` : `Hits ${who} for ${total}${each}.`;
    case "self_damage":
      return `Costs you ${total} HP${spread}.`;
    case "heal_gain":
      return `Heals ${who} ${total} HP${spread}.`;
    case "heal_steal":
      return `Takes ${total} HP from ${who}${each}${spread} and gives it to you.`;
    case "shield_gain":
      return `Wards ${who} against the next ${total} damage.`;
    case "shield_steal":
      return `Steals up to ${total} ward from ${who}${each}.`;
    case "energy_gain":
    case "energy_regen":
      return `Gives ${who} ${total} corruption${spread}.`;
    case "energy_steal":
      return `Drains up to ${total} corruption from ${who}${each}${spread}.`;
    case "heal_block":
      return `Stops ${who} healing for ${total} rite${s(total)}.`;
    case "shield_block":
      return `Stops ${who} gaining ward for ${total} rite${s(total)}.`;
    case "energy_block":
      return `Stops ${who} gaining corruption for ${total} rite${s(total)}.`;
    case "affliction_amplify":
      return `Feeds the worst curse on ${who}: +${total}${each}${spread}.`;
    case "affliction_transfer":
      return `Moves your worst curse onto ${who}.`;
    case "discard_burn":
      return `Burns up to ${total} card${s(total)} in ${WHOSE[effect.targetMode]} discard pile.`;
    case "draw_boost":
      return `You draw ${total} extra card${s(total)}${spread}.`;
    case "draw_reduction":
      return `Makes ${who} discard up to ${total} card${s(total)}${each}${spread}.`;
  }
}

/** Every effect of a card, the one it is "about" first. */
export function orderedEffects(card: CardDefinition): CardEffect[] {
  const lead = leadEffect(card);
  return lead ? [lead, ...card.effects.filter((e) => e !== lead)] : card.effects;
}

/** The unit behind an effect's total, for "12 cards · 340 damage". */
export const EFFECT_UNIT: Record<EffectType, string> = {
  damage: "damage",
  self_damage: "HP lost",
  heal_gain: "HP",
  heal_steal: "HP taken",
  shield_gain: "ward",
  shield_steal: "ward taken",
  energy_gain: "corruption",
  energy_regen: "corruption",
  energy_steal: "drained",
  heal_block: "rites",
  shield_block: "rites",
  energy_block: "rites",
  affliction_amplify: "curse power",
  affliction_transfer: "curses moved",
  discard_burn: "burned",
  draw_boost: "cards drawn",
  draw_reduction: "discarded",
};

/** The effect's number alone, to stand next to its icon where there is no room for words. */
export function effectMark(effect: CardEffect, pattern: CompoundPattern): string {
  if (effect.type.endsWith("_block") || effect.type === "affliction_transfer" || effect.type === "affliction_amplify") return "";
  return `${effectTotal(effect, pattern)}`;
}

/** The effect as a label: what it does and how much, in two or three words. */
export function effectRune(effect: CardEffect, pattern: CompoundPattern): string {
  const n = effectTotal(effect, pattern);
  switch (effect.type) {
    case "damage": return `${n} damage`;
    case "self_damage": return `Costs ${n} HP`;
    case "heal_gain": return `Heal ${n}`;
    case "heal_steal": return `Steal ${n} HP`;
    case "shield_gain": return `Ward ${n}`;
    case "shield_steal": return `Steal ${n} ward`;
    case "energy_gain":
    case "energy_regen": return `Gain ${n} corruption`;
    case "energy_steal": return `Steal ${n} corruption`;
    case "heal_block": return "No healing";
    case "shield_block": return "No ward";
    case "energy_block": return "No corruption";
    case "affliction_amplify": return "Worsen a curse";
    case "affliction_transfer": return "Pass on a curse";
    case "discard_burn": return `Destroy ${n} card${s(n)}`;
    case "draw_boost": return `Draw ${n} more`;
    case "draw_reduction": return `Discard ${n}`;
  }
}
