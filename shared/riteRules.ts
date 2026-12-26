/**
 * Rules that sit on top of the card game: DEBT, VOWS, ALLIANCE and BACKSTAB.
 * (The OFFERING lives in ./offering.ts.) Pure: no database, no UI.
 *
 * Where the state lives. The database cannot take new columns from here, and
 * its check on active_effects.effect_type allows only "damage" both before
 * and after docs/effect-types-migration.sql. So each of these is an
 * active_effects row of type "damage" whose card_id starts with "~": a
 * MARKER. A marker is never a curse. Anything that walks damage rows as
 * curses must skip markers (isMarkerRow).
 */

import { getCompoundTick, MAX_ENERGY } from "./gameTypes";

// ─── Markers ─────────────────────────────────────────────────
export const MARKER_PREFIX = "~";
export const DEBT_MARK = "~debt";
export const VOW_MARK = "~vow:";
export const PACT_MARK = "~pact";
export const PACT_OFFER_MARK = "~pactoffer";
export const OATHBREAKER_MARK = "~oathbreaker";

export function isMarkerId(cardId: unknown): boolean {
  return typeof cardId === "string" && cardId.startsWith(MARKER_PREFIX);
}

/** True for a stored row (snake_case) or a client effect (camelCase) that is a marker. */
export function isMarkerRow(row: { card_id?: unknown; cardId?: unknown } | null | undefined): boolean {
  return !!row && isMarkerId(row.card_id ?? row.cardId);
}

// ─── Debt ────────────────────────────────────────────────────
/**
 * DEBT. A player may seal cards costing more than their corruption. The
 * shortfall is borrowed and becomes debt. At the end of every rite unspent
 * corruption pays debt first, and whatever is still owed bleeds HP. The bleed
 * climbs the standard compound curve for as long as the debt stays open.
 * Debt ignores shields and is nobody's attack: nothing reflects or feeds on it.
 */
export const DEBT_LIMIT = 2;
/** HP lost per point owed on the first rite in debt. */
export const DEBT_BLEED = 8;

export function debtBleed(points: number, ritesInDebt: number, halved = false): number {
  if (points <= 0) return 0;
  const raw = points * DEBT_BLEED * getCompoundTick("standard", Math.max(0, ritesInDebt));
  return Math.max(1, Math.round(halved ? raw / 2 : raw));
}

/** Corruption a player can spend this rite: what they hold, plus fuel, plus what they may still borrow. */
export function spendLimit(energy: number, fuel: number, debtPoints: number): { own: number; credit: number; total: number } {
  const own = Math.min(energy + fuel, MAX_ENERGY);
  const credit = Math.max(0, DEBT_LIMIT - Math.max(0, debtPoints));
  return { own, credit, total: own + credit };
}

// ─── Vows ────────────────────────────────────────────────────
/**
 * VOWS. Three times a game a player swears one of three vows offered to
 * them. A vow lasts the whole game. The three on offer are fixed by the game
 * and the seat, so every client and the server see the same ones.
 */
export type VowId = "kindling" | "clean_cut" | "long_burn" | "forgiven" | "hoard" | "iron" | "malice";

export const VOW_IDS: readonly VowId[] = ["kindling", "clean_cut", "long_burn", "forgiven", "hoard", "iron", "malice"];

export const VOW_IRON_HP = 40;
export const VOW_MALICE_MULT = 1.25;
export const VOW_KINDLING_FUEL = 2;
export const VOW_LONG_BURN_RITES = 2;

/** perk: the vow in a few words. text: exactly what it does. good: who should take it. */
export const VOWS: Record<VowId, { name: string; perk: string; text: string; good: string }> = {
  kindling: {
    name: "Vow of Kindling",
    perk: `Sacrifice for +${VOW_KINDLING_FUEL} corruption`,
    text: `A card you sacrifice for corruption gives ${VOW_KINDLING_FUEL} instead of 1.`,
    good: "you want to play expensive cards early",
  },
  clean_cut: {
    name: "Vow of the Clean Cut",
    perk: "End a curse, not just halve it",
    text: "When you sacrifice a card against a curse on you, that curse ends.",
    good: "you plan to outlive everyone",
  },
  long_burn: {
    name: "Vow of the Long Burn",
    perk: `Stretch your curses by ${VOW_LONG_BURN_RITES} rites`,
    text: `When you sacrifice a card to extend one of your curses, it runs ${VOW_LONG_BURN_RITES} rites longer instead of 1.`,
    good: "your cards deal damage over time",
  },
  forgiven: {
    name: "Vow of Absolution",
    perk: "Overspending costs half the HP",
    text: "Playing more than you can pay for puts you in debt, and debt costs HP every rite. Yours costs half.",
    good: "you often want one more card than you can afford",
  },
  hoard: {
    name: "Vow of the Hoard",
    perk: "Draw 2 cards a rite",
    text: "You draw 2 cards every rite instead of 1.",
    good: "you play cheap cards and run out of them",
  },
  iron: {
    name: "Vow of Iron",
    perk: `+${VOW_IRON_HP} HP`,
    text: `You gain ${VOW_IRON_HP} HP right now, and your maximum goes up by ${VOW_IRON_HP} too.`,
    good: "you want to be harder to kill",
  },
  malice: {
    name: "Vow of Malice",
    perk: `+${Math.round((VOW_MALICE_MULT - 1) * 100)}% damage`,
    text: `Damage cards you play on rivals hit ${Math.round((VOW_MALICE_MULT - 1) * 100)}% harder.`,
    good: "you want to win by hitting hard",
  },
};

/** A vow opens at each of these rites. */
export const VOW_RITES: readonly number[] = [1, 7, 13];
export const VOW_CHOICES = 3;

/** Extra seconds to seal on a rite where a vow is sworn: there is one more thing to read. */
export const VOW_RITE_EXTRA_SECONDS = 15;
/** Seconds players get to seal once the first seal is in. */
export function selectionSeconds(base: number, round: number): number {
  return base + ((VOW_RITES as readonly number[]).includes(round) ? VOW_RITE_EXTRA_SECONDS : 0);
}

/** How many vows a player may hold by this rite. */
export function vowSlotsOpen(round: number): number {
  return VOW_RITES.filter((r) => round >= r).length;
}

export function vowIdOfMarker(cardId: unknown): VowId | null {
  if (typeof cardId !== "string" || !cardId.startsWith(VOW_MARK)) return null;
  const id = cardId.slice(VOW_MARK.length) as VowId;
  return VOW_IDS.includes(id) ? id : null;
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The vows offered for a slot: up to three the player has not sworn, in an
 * order fixed by the seed (game id + seat row id) and the slot.
 */
export function vowOptions(seed: string, slot: number, taken: readonly VowId[]): VowId[] {
  const pool = VOW_IDS.filter((id) => !taken.includes(id));
  const rand = seededRandom(hashSeed(`${seed}#${slot}`));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, VOW_CHOICES);
}

// ─── Alliance and Backstab ───────────────────────────────────
// (The code and the stored markers still say "pact"; the game says ALLIANCE.)
/**
 * ALLIANCE. A player asks one rival. If that rival asked them in the same
 * rite, or answers the next rite, they are allied. Trust compounds: the two
 * share one STACK that grows on the same curve as the cards, 10, 20, 40, 70.
 * Meanwhile their duo and area cards pass over each other.
 *
 *   Honour it: after its last rite both heal a share of the full stack.
 *   BACKSTAB:  in any rite either of them can take it. The whole stack hits
 *              the ally, straight through ward, and the backstabber drains
 *              half. They are a Traitor from then on: nobody can ally with
 *              them, and the one they stabbed hits them harder.
 *   If both stab in the same rite both are hit and neither drains.
 *
 * STAND ALONE. While others are allied, whoever is not gains corruption.
 *
 * The numbers were set by simulation: four seats of the same sin and the same
 * skill, 2,800 games each (give or take 0.8 points), so 25% is even. Against
 * a loyal table, refusing every alliance wins 23%, stabbing at once 22%,
 * stabbing at the end 26%. Against late backstabbers, stabbing a rite before
 * them wins 27%, staying loyal 24%, refusing 24%.
 */
export const PACT_RITES = 4;
export const STACK_BASE = 10;
export const HONOUR_SHARE = 0.35;
export const BACKSTAB_DRAIN = 0.5;
export const GRUDGE_MULT = 1.25;
export const LONE_INCOME = 1;

/** The stack two allies share after this many rites together. */
export function allianceStack(ritesHeld: number): number {
  let total = 0;
  for (let i = 0; i < Math.min(ritesHeld, PACT_RITES); i++) total += STACK_BASE * getCompoundTick("standard", i);
  return total;
}

/** The stack rite by rite: [10, 20, 40, 70]. */
export const STACK_STEPS: readonly number[] = Array.from({ length: PACT_RITES }, (_, i) => allianceStack(i + 1));
/** HP each ally heals when the alliance is honoured to the end. */
export const HONOUR_HEAL = Math.round(allianceStack(PACT_RITES) * HONOUR_SHARE);
/** HP a backstab gives the one who does it. */
export function backstabDrain(stack: number): number {
  return Math.round(stack * BACKSTAB_DRAIN);
}
/** Rites two players have been allied, counting the current one. The rite it was struck in is 0. */
export function ritesAllied(pact: { sinceRound: number } | null | undefined, round: number): number {
  return pact ? Math.max(0, round - pact.sinceRound) : 0;
}

/** Sealed with the cards: "I take the stack". */
export interface SealedBackstab {
  backstab: string; // the ally's player_id
  playerId: string;
  gamePlayerId: string;
}

export function sealedBackstabOf(lockedCards: unknown): SealedBackstab | null {
  if (!Array.isArray(lockedCards)) return null;
  return lockedCards.find((e) => !!e && typeof e === "object" && typeof e.backstab === "string" && typeof e.playerId === "string") ?? null;
}

/** Sealed with the cards: "I ask (or accept) this player as my ally". */
export interface SealedPact {
  pact: string; // target player_id
  playerId: string;
  gamePlayerId: string;
}

export function isSealedPact(entry: unknown): entry is SealedPact {
  const e = entry as SealedPact | null;
  return !!e && typeof e === "object" && typeof e.pact === "string" && typeof e.playerId === "string";
}

export function sealedPactOf(lockedCards: unknown): SealedPact | null {
  if (!Array.isArray(lockedCards)) return null;
  return lockedCards.find(isSealedPact) ?? null;
}

// ─── What the board needs to know about a seat ───────────────
export interface SeatExtras {
  /** Debt owed and how many rites it has been open. */
  debt: { points: number; rites: number } | null;
  vows: VowId[];
  /** game_players row id of the ally, the rite it was struck in, and the last rite it holds. */
  pact: { partnerId: string; sinceRound: number; untilRound: number } | null;
  /** Row ids of players whose pact offer to this seat is open. */
  pactOffersFrom: string[];
  /** Row id of the player this seat has an open offer to. */
  pactOfferTo: string | null;
  /** This seat backstabbed someone: no more alliances. */
  oathbreaker: boolean;
  /** Row ids of the players who backstabbed this seat. Damage on them is raised. */
  betrayedBy: string[];
}

export function emptySeatExtras(): SeatExtras {
  return { debt: null, vows: [], pact: null, pactOffersFrom: [], pactOfferTo: null, oathbreaker: false, betrayedBy: [] };
}

/** Read every seat's extras out of the game's active_effects rows (snake_case). */
export function seatExtrasFromRows(rows: readonly any[], seatRowIds: readonly string[]): Record<string, SeatExtras> {
  const out: Record<string, SeatExtras> = {};
  for (const id of seatRowIds) out[id] = emptySeatExtras();
  for (const row of rows) {
    if (!isMarkerRow(row)) continue;
    const seat = out[row.target_player_id];
    if (!seat) continue;
    const cardId = row.card_id as string;
    if (cardId === DEBT_MARK) {
      if ((row.base_value ?? 0) > 0) seat.debt = { points: row.base_value, rites: row.current_tick ?? 0 };
    } else if (cardId === PACT_MARK) {
      seat.pact = { partnerId: row.source_player_id, sinceRound: row.applied_at_round ?? 0, untilRound: (row.applied_at_round ?? 0) + (row.duration_rounds ?? 0) };
    } else if (cardId === PACT_OFFER_MARK) {
      seat.pactOffersFrom.push(row.source_player_id);
      const from = out[row.source_player_id];
      if (from) from.pactOfferTo = row.target_player_id;
    } else if (cardId === OATHBREAKER_MARK) {
      seat.oathbreaker = true;
      // The marker names the one who was stabbed.
      if (row.source_player_id !== row.target_player_id) out[row.source_player_id]?.betrayedBy.push(row.target_player_id);
    } else {
      const vow = vowIdOfMarker(cardId);
      if (vow && !seat.vows.includes(vow)) seat.vows.push(vow);
    }
  }
  return out;
}

/** Can `self` ask or accept an alliance with `other` right now? */
export function canPact(self: SeatExtras | undefined, other: SeatExtras | undefined, aliveCount: number): boolean {
  if (!self || !other) return false;
  if (aliveCount <= 2) return false;
  return !self.oathbreaker && !other.oathbreaker && !self.pact && !other.pact;
}
