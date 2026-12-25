/**
 * One name and one colour family per effect type, shared by the card face
 * and the player panel so the same effect reads the same everywhere.
 */
import type { EffectType, TargetMode } from "@shared/gameTypes";
import type { BarTone } from "@/components/CompoundBars";

export const EFFECT_META: Record<EffectType, { name: string; tone: BarTone; hint: string }> = {
  damage: { name: "Hurt", tone: "harm", hint: "Damages the target" },
  self_damage: { name: "Backlash", tone: "harm", hint: "Damages you, as the card's price" },
  heal_gain: { name: "Mend", tone: "help", hint: "Restores HP" },
  heal_steal: { name: "Siphon", tone: "harm", hint: "Takes HP from the target and gives it to the caster" },
  shield_gain: { name: "Ward", tone: "ward", hint: "Adds a shield that absorbs damage" },
  shield_steal: { name: "Crack Ward", tone: "ward", hint: "Steals the target's shield" },
  energy_gain: { name: "Recharge", tone: "neutral", hint: "Restores corruption" },
  energy_steal: { name: "Drain", tone: "neutral", hint: "Steals corruption from the target" },
  heal_block: { name: "Cursed", tone: "neutral", hint: "The target cannot heal" },
  shield_block: { name: "Shatter", tone: "neutral", hint: "The target cannot gain shields" },
  energy_block: { name: "Exhaust", tone: "neutral", hint: "The target cannot gain corruption" },
  affliction_amplify: { name: "Intensify", tone: "harm", hint: "Amplifies the target's afflictions" },
  affliction_transfer: { name: "Redirect", tone: "neutral", hint: "Moves your afflictions to the target" },
  discard_burn: { name: "Devour", tone: "neutral", hint: "Burns cards from the target's hand" },
  energy_regen: { name: "Sustain", tone: "neutral", hint: "Regenerates corruption each rite" },
  draw_boost: { name: "Insight", tone: "neutral", hint: "Draw extra cards" },
  draw_reduction: { name: "Fog", tone: "neutral", hint: "The target draws fewer cards" },
};

/** Who an effect lands on, in two words or fewer. Single-target is the default and says nothing. */
export const TARGET_NOTE: Partial<Record<TargetMode, string>> = {
  self: "you",
  aoe: "everyone",
  duo: "two foes",
};
