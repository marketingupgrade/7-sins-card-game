/**
 * Compound forecast — "what is already compounding on this player".
 *
 * The game's one idea is that every card keeps ticking, and the ticks grow.
 * This module turns the active effects (and the cards a player has selected
 * but not yet sealed) into the per-rite HP changes the board draws as bars.
 *
 * Timing mirrors client/src/lib/gameEngine.ts:
 *   - A sealed card applies tick 0 immediately, is stored at current_tick 1,
 *     and the round boundary that follows ticks every stored effect once.
 *     So in the rite a card is played, ticks 0 AND 1 land.
 *   - A stored effect at current_tick t lands tick t at the end of this
 *     rite, t+1 the rite after, … until t reaches its duration.
 *
 * Shields are not subtracted: the forecast is what is coming, not what
 * will get through.
 */

import { LUST_TEMPTATION_PCT, type SinType } from "@shared/gameTypes";
import {
  ActiveEffect,
  CardDefinition,
  CardEffect,
  CompoundPattern,
  EffectType,
  PlayerState,
  getCompoundTickValue,
} from "@shared/gameTypes";
import { byShareLeft, hpOf } from "@shared/turnOrder";

/** Effects that take HP from their target. */
const HARM: ReadonlySet<EffectType> = new Set<EffectType>(["damage", "self_damage", "heal_steal"]);
/** Effects that give HP to their target. */
const HELP: ReadonlySet<EffectType> = new Set<EffectType>(["heal_gain"]);

/** Does this effect type move HP at all (as opposed to energy, cards, blocks)? */
export function movesHp(type: EffectType): boolean {
  return HARM.has(type) || HELP.has(type);
}

/** One rite of the forecast. `harm` and `help` are both ≥ 0. */
export interface ForecastStep {
  harm: number;
  help: number;
  /** help − harm */
  net: number;
}

function emptySteps(n: number): ForecastStep[] {
  return Array.from({ length: n }, () => ({ harm: 0, help: 0, net: 0 }));
}

function add(step: ForecastStep, type: EffectType, value: number, asSource = false) {
  if (asSource) {
    // heal_steal heals whoever cast it
    if (type === "heal_steal") step.help += value;
  } else if (HARM.has(type)) {
    step.harm += value;
  } else if (HELP.has(type)) {
    step.help += value;
  }
  step.net = step.help - step.harm;
}

/** HP Lust gets back from one tick of its damage, as the engine rounds it. */
const temptation = (tick: number) => Math.round(tick * LUST_TEMPTATION_PCT);

/** Every tick value of one card effect, in order. */
export function effectTicks(effect: CardEffect, pattern: CompoundPattern): number[] {
  // Ward does not tick: the engine puts it up once when the card lands, and
  // once more if the effect lasts. Both are there from the first rite.
  if (effect.type === "shield_gain") {
    const ward = getCompoundTickValue(effect.baseValue, pattern, 0);
    return effect.duration > 1 ? [ward, Math.round(effect.baseValue)] : [ward];
  }
  return Array.from({ length: Math.max(1, effect.duration) }, (_, t) =>
    getCompoundTickValue(effect.baseValue, pattern, t)
  );
}

/**
 * HP changes already locked in for one player over the next `steps` rites.
 * Index 0 lands at the end of the current rite.
 */
export function forecastActive(
  effects: readonly ActiveEffect[],
  gamePlayerId: string,
  steps = 4,
  /** The player's sin: Lust heals from every later tick of its damage. */
  sin?: SinType | null
): ForecastStep[] {
  const out = emptySteps(steps);
  for (const e of effects) {
    const isTarget = e.targetPlayerId === gamePlayerId;
    const isSource = e.sourcePlayerId === gamePlayerId && !isTarget;
    const tempts = isSource && sin === "lust" && e.effectType === "damage";
    if (!isTarget && !tempts && !(isSource && e.effectType === "heal_steal")) continue;
    if (!movesHp(e.effectType)) continue;
    const pattern = e.compoundPattern ?? "standard";
    const start = e.currentTick ?? 0;
    for (let k = 0; k < steps; k++) {
      const tick = start + k;
      if (tick >= e.durationRounds) break;
      const value = getCompoundTickValue(e.baseValue, pattern, tick);
      if (tempts) add(out[k], "heal_gain", temptation(value));
      else add(out[k], e.effectType, value, !isTarget);
    }
  }
  return out;
}

/** A card the player has picked this rite but not sealed yet. */
export interface PendingPlay {
  card: CardDefinition;
  /** Chosen target's player id (PlayerState.id), for single-target cards. */
  targetPlayerId?: string;
}

/** Who a card effect will land on — same rules as the engine's resolveTargets. */
export function resolveEffectTargets(
  effect: CardEffect,
  caster: PlayerState,
  players: readonly PlayerState[],
  targetPlayerId?: string,
  /** true = what the engine does with no target (enemy with the smallest share of HP left); false = what the UI previews. */
  autoPick = false
): PlayerState[] {
  const alive = players.filter((p) => p.isAlive);
  const enemies = alive.filter((p) => p.id !== caster.id);
  const byHp = [...enemies].sort((a, b) => byShareLeft(hpOf(a), hpOf(b)) || (a.tieRank ?? 0) - (b.tieRank ?? 0));
  switch (effect.targetMode) {
    case "self":
      return [caster];
    case "single": {
      if (targetPlayerId) {
        const t = alive.find((p) => p.id === targetPlayerId);
        return t ? [t] : [];
      }
      // Untargeted in a multi-player game: the engine would pick the
      // enemy with the smallest share of HP left, but the UI asks for a target first — show nothing
      // until one is chosen, unless there is only one possible victim.
      if (autoPick) return byHp.slice(0, 1);
      return enemies.length === 1 ? enemies : [];
    }
    case "duo":
      return byHp.slice(0, 2);
    case "aoe":
      return enemies;
    default:
      return [];
  }
}

/** What the table's rules do to a pick, beyond the card itself. */
export interface PendingRules {
  /** Damage multiplier against this player (vengeance, a joint strike, Malice). */
  boost?: (targetId: string) => number;
  /** An ally: area and duo cards pass over them. */
  spareId?: string;
  /** Changes that come from no card: the knife, parting in peace. */
  extra?: readonly { playerId: string; type: EffectType; value: number }[];
}

/**
 * What the caster's selected cards would add to every player's forecast if
 * sealed now. Keyed by PlayerState.id. Index 0 = this rite (ticks 0 + 1).
 */
export function forecastPending(
  plays: readonly PendingPlay[],
  caster: PlayerState | undefined,
  players: readonly PlayerState[],
  steps = 4,
  rules: PendingRules = {}
): Record<string, ForecastStep[]> {
  const out: Record<string, ForecastStep[]> = {};
  if (!caster) return out;
  const stepsFor = (id: string) => (out[id] ??= emptySteps(steps));

  for (const { playerId, type, value } of rules.extra ?? []) if (value) add(stepsFor(playerId)[0], type, value);
  const unallied = rules.spareId ? players.filter((p) => p.id !== rules.spareId) : players;

  for (const { card, targetPlayerId } of plays) {
    for (const effect of card.effects) {
      if (!movesHp(effect.type)) continue;
      const targets = resolveEffectTargets(effect, caster, effect.targetMode === "single" ? players : unallied, targetPlayerId);
      for (const target of targets) {
        const boost = effect.type === "damage" && target.id !== caster.id ? rules.boost?.(target.id) ?? 1 : 1;
        const ticks = effectTicks(boost === 1 ? effect : { ...effect, baseValue: Math.round(effect.baseValue * boost) }, card.compoundPattern);
        for (let k = 0; k < steps; k++) {
          // step 0 takes ticks 0 and 1; step k takes tick k + 1
          const value = k === 0 ? ticks[0] + (ticks[1] ?? 0) : ticks[k + 1] ?? 0;
          if (!value) continue;
          add(stepsFor(target.id)[k], effect.type, value);
          if (effect.type === "damage" && caster.chosenSin === "lust" && target.id !== caster.id) {
            // The first hit does not heal, the ticks after it do.
            const later = (k === 0 ? ticks[1] : ticks[k + 1]) ?? 0;
            if (later) add(stepsFor(caster.id)[k], "heal_gain", temptation(later));
          }
          if (effect.type === "heal_steal" && target.id !== caster.id) {
            add(stepsFor(caster.id)[k], effect.type, value, true);
          }
        }
      }
    }
  }
  return out;
}

/** Sum of two forecasts of the same length. */
export function mergeForecast(a: ForecastStep[], b?: ForecastStep[]): ForecastStep[] {
  if (!b) return a;
  return a.map((s, i) => {
    const harm = s.harm + (b[i]?.harm ?? 0);
    const help = s.help + (b[i]?.help ?? 0);
    return { harm, help, net: help - harm };
  });
}

/** The effect a card is "about": its first HP-moving effect on someone else, else its first effect. */
export function leadEffect(card: CardDefinition): CardEffect | undefined {
  return (
    card.effects.find((e) => movesHp(e.type) && e.type !== "self_damage" && e.targetMode !== "self") ??
    card.effects.find((e) => e.type !== "self_damage") ??
    card.effects[0]
  );
}
