/**
 * Rules that sit on top of the card game: DEBT, VOWS and PACTS.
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

/** The three uses of an offering, as the board names them. */
export const OFFERING_LABEL = { fuel: "Fuel", sever: "Sever", stoke: "Stoke" } as const;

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

export const VOWS: Record<VowId, { name: string; text: string }> = {
  kindling: { name: "Vow of Kindling", text: `A card offered as fuel gives ${VOW_KINDLING_FUEL} corruption.` },
  clean_cut: { name: "Vow of the Clean Cut", text: "When you sever a curse, it ends." },
  long_burn: { name: "Vow of the Long Burn", text: `When you stoke a curse, it runs ${VOW_LONG_BURN_RITES} rites longer.` },
  forgiven: { name: "Vow of Absolution", text: "Your debt bleeds half as much." },
  hoard: { name: "Vow of the Hoard", text: "Draw 2 cards each rite." },
  iron: { name: "Vow of Iron", text: `Gain ${VOW_IRON_HP} HP, now and to your limit.` },
  malice: { name: "Vow of Malice", text: `Your damage is ${Math.round((VOW_MALICE_MULT - 1) * 100)}% higher.` },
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

// ─── Pacts ───────────────────────────────────────────────────
/**
 * PACTS. A player seals an offer to one rival. If that rival offered them one
 * in the same rite, or answers the next rite, the pact is struck. While it
 * holds, each partner gains corruption every rite and their duo and
 * area cards pass over the other.
 *
 * BETRAYAL. Sealing a single-target card at your partner breaks the pact:
 * that card's damage is higher, and the betrayer is an Oathbreaker for the
 * rest of the game — no more pacts.
 */
export const PACT_RITES = 3;
export const PACT_INCOME = 1;
export const BETRAYAL_MULT = 1.5;

/** Sealed with the cards: "I offer (or accept) a pact with this player". */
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
  /** game_players row id of the pact partner, and the last rite the pact holds. */
  pact: { partnerId: string; untilRound: number } | null;
  /** Row ids of players whose pact offer to this seat is open. */
  pactOffersFrom: string[];
  /** Row id of the player this seat has an open offer to. */
  pactOfferTo: string | null;
  oathbreaker: boolean;
}

export function emptySeatExtras(): SeatExtras {
  return { debt: null, vows: [], pact: null, pactOffersFrom: [], pactOfferTo: null, oathbreaker: false };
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
      seat.pact = { partnerId: row.source_player_id, untilRound: (row.applied_at_round ?? 0) + (row.duration_rounds ?? 0) };
    } else if (cardId === PACT_OFFER_MARK) {
      seat.pactOffersFrom.push(row.source_player_id);
      const from = out[row.source_player_id];
      if (from) from.pactOfferTo = row.target_player_id;
    } else if (cardId === OATHBREAKER_MARK) {
      seat.oathbreaker = true;
    } else {
      const vow = vowIdOfMarker(cardId);
      if (vow && !seat.vows.includes(vow)) seat.vows.push(vow);
    }
  }
  return out;
}

/** Can `self` propose or accept a pact with `other` right now? */
export function canPact(self: SeatExtras | undefined, other: SeatExtras | undefined, aliveCount: number): boolean {
  if (!self || !other) return false;
  if (aliveCount <= 2) return false;
  return !self.oathbreaker && !other.oathbreaker && !self.pact && !other.pact;
}
