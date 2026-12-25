/**
 * THE OFFERING
 *
 * Once per rite a player may give one card from their hand to the void. The
 * card is gone for good, and the player chooses what it buys:
 *
 *   fuel  — +1 corruption, spendable in the same rite
 *   sever — the worst curse on them is cut in half
 *   stoke — their strongest curse on a rival runs one rite longer, and that
 *           extra tick is the next step up its compound curve
 *
 * An offering is sealed with the cards and lands first at the reveal, so
 * nobody sees it coming. Sever and stoke pull on the same thing from both
 * ends: the caster feeds a curse, the victim cuts it.
 *
 * Everything here is pure so the engine, the bots and the board agree on
 * which curse an offering touches and what it is worth.
 */

import { getCompoundTickValue, type CompoundPattern } from "./gameTypes";

export type OfferingMode = "fuel" | "sever" | "stoke";

export const OFFERING_MODES: readonly OfferingMode[] = ["fuel", "sever", "stoke"];

/** Corruption a fuel offering gives. */
export const OFFERING_FUEL = 1;

/** An offering as a player sends it with their seal. */
export interface OfferingChoice {
  cardId: string;
  mode: OfferingMode;
}

/**
 * An offering as stored in a player's locked_cards row. It has no `cardId`
 * key on purpose: everything that reads sealed cards looks for one, so an
 * offering is never mistaken for a card being played.
 */
export interface SealedOffering {
  offer: OfferingMode;
  offerCardId: string;
  playerId: string;
  gamePlayerId: string;
}

export function isSealedOffering(entry: unknown): entry is SealedOffering {
  const e = entry as SealedOffering | null;
  return !!e && typeof e === "object" && typeof e.offerCardId === "string" && OFFERING_MODES.includes(e.offer);
}

/** The offering in a player's locked_cards row, if they sealed one. */
export function sealedOfferingOf(lockedCards: unknown): SealedOffering | null {
  if (!Array.isArray(lockedCards)) return null;
  return lockedCards.find(isSealedOffering) ?? null;
}

/** The part of a running effect an offering cares about. */
export interface Curse {
  id: string;
  /** game_players row id of whoever suffers it */
  targetId: string;
  /** game_players row id of whoever cast it */
  sourceId: string | null;
  effectType: string;
  baseValue: number;
  /** 0-based index of the next tick to land */
  tick: number;
  duration: number;
  pattern: CompoundPattern;
}

/** A stored active_effects row as a Curse. */
export function curseFromRow(row: any): Curse {
  return {
    id: row.id,
    targetId: row.target_player_id,
    sourceId: row.source_player_id ?? null,
    effectType: row.effect_type,
    baseValue: row.base_value ?? 0,
    tick: row.current_tick ?? 0,
    duration: row.duration_rounds ?? 0,
    pattern: (row.compound_pattern || "standard") as CompoundPattern,
  };
}

/** A board effect (camelCase, as the client holds it) as a Curse. */
export function curseFromEffect(e: {
  id: string;
  targetPlayerId: string;
  sourcePlayerId?: string | null;
  effectType: string;
  baseValue: number;
  currentTick?: number;
  durationRounds: number;
  compoundPattern?: CompoundPattern;
}): Curse {
  return {
    id: e.id,
    targetId: e.targetPlayerId,
    sourceId: e.sourcePlayerId ?? null,
    effectType: e.effectType,
    baseValue: e.baseValue,
    tick: e.currentTick ?? 0,
    duration: e.durationRounds,
    pattern: e.compoundPattern ?? "standard",
  };
}

/** Damage still to come from a curse if nothing touches it. */
export function curseRemaining(c: Pick<Curse, "baseValue" | "tick" | "duration" | "pattern">): number {
  let total = 0;
  for (let t = Math.max(0, c.tick); t < c.duration; t++) total += getCompoundTickValue(c.baseValue, c.pattern, t);
  return total;
}

/** Base value of a curse after it is severed. Zero means it ends. */
export function severedBase(baseValue: number): number {
  return Math.floor(baseValue / 2);
}

/** Damage a sever takes off a curse. */
export function severSaves(c: Curse): number {
  return curseRemaining(c) - curseRemaining({ ...c, baseValue: severedBase(c.baseValue) });
}

/** Damage a stoke adds: the tick one step past where the curse would have ended. */
export function stokeAdds(c: Curse): number {
  return getCompoundTickValue(c.baseValue, c.pattern, c.duration);
}

const byIdThen = (a: Curse, b: Curse) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * The curse a sever cuts: of the damage running on `selfId`, the one with the
 * most still to come. Self-inflicted damage counts, so a player can cut their
 * own cards' price.
 */
export function severTarget(curses: readonly Curse[], selfId: string): Curse | null {
  const mine = curses.filter(
    (c) => c.targetId === selfId && (c.effectType === "damage" || c.effectType === "self_damage") && c.tick < c.duration
  );
  if (mine.length === 0) return null;
  return [...mine].sort((a, b) => curseRemaining(b) - curseRemaining(a) || b.baseValue - a.baseValue || byIdThen(a, b))[0];
}

/**
 * The curse a stoke feeds: of the damage `selfId` has running on living
 * rivals, the one whose extra tick would be largest.
 */
export function stokeTarget(curses: readonly Curse[], selfId: string, aliveIds?: ReadonlySet<string>): Curse | null {
  const mine = curses.filter(
    (c) =>
      c.sourceId === selfId &&
      c.targetId !== selfId &&
      c.effectType === "damage" &&
      c.tick < c.duration &&
      (!aliveIds || aliveIds.has(c.targetId))
  );
  if (mine.length === 0) return null;
  return [...mine].sort((a, b) => stokeAdds(b) - stokeAdds(a) || curseRemaining(b) - curseRemaining(a) || byIdThen(a, b))[0];
}

/** Offerings resolve severs first, then stokes, then fuel. */
export function offeringOrder(mode: OfferingMode): number {
  return mode === "sever" ? 0 : mode === "stoke" ? 1 : 2;
}
