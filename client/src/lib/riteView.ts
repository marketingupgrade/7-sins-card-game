/**
 * What the board says about the OFFERING, DEBT, VOWS and PACTS.
 * Pure, so the numbers and the words are tested without a browser.
 */

import { CARD_MAP } from "@shared/cardData";
import { MAX_ENERGY, type ActiveEffect, type PlayerState } from "@shared/gameTypes";
import {
  curseFromEffect,
  curseRemaining,
  severSaves,
  severTarget,
  stokeAdds,
  stokeTarget,
  type OfferingChoice,
  type OfferingMode,
} from "@shared/offering";
import {
  DEBT_LIMIT,
  OFFERING_LABEL,
  VOW_KINDLING_FUEL,
  VOW_LONG_BURN_RITES,
  canPact,
  debtBleed,
  type SeatExtras,
} from "@shared/riteRules";
import { OFFERING_FUEL } from "@shared/offering";

const NO_EXTRAS: SeatExtras = { debt: null, vows: [], pact: null, pactOffersFrom: [], pactOfferTo: null, oathbreaker: false };
export const extrasOf = (p: PlayerState | null | undefined): SeatExtras => p?.extras ?? NO_EXTRAS;

/** Corruption a fuel offering gives this player. */
export function fuelGain(me: PlayerState | null | undefined): number {
  return extrasOf(me).vows.includes("kindling") ? VOW_KINDLING_FUEL : OFFERING_FUEL;
}

export interface OfferingOption {
  mode: OfferingMode;
  label: string;
  /** False when there is nothing for this use to act on. */
  available: boolean;
  /** One line: what it does right now, with the number. */
  detail: string;
}

/** The three uses of an offering, as they stand for this player right now. */
export function offeringOptions(me: PlayerState, players: readonly PlayerState[], effects: readonly ActiveEffect[]): OfferingOption[] {
  const mine = extrasOf(me);
  const curses = effects.map(curseFromEffect);
  const alive = new Set(players.filter((p) => p.isAlive).map((p) => p.gamePlayerId));
  const cut = severTarget(curses, me.gamePlayerId);
  const feed = stokeTarget(curses, me.gamePlayerId, alive);
  const nameOf = (effectId: string) => CARD_MAP[effects.find((e) => e.id === effectId)?.cardId ?? ""]?.name ?? "a curse";
  const fuel = fuelGain(me);
  const atLimit = me.currentEnergy >= MAX_ENERGY;

  const options: OfferingOption[] = [
    {
      mode: "fuel",
      label: OFFERING_LABEL.fuel,
      available: true,
      detail: atLimit ? `You already hold ${MAX_ENERGY} corruption, the most you can.` : `+${fuel} corruption to spend this rite.`,
    },
  ];

  if (cut) {
    const ends = mine.vows.includes("clean_cut");
    const saved = ends ? curseRemaining(cut) : severSaves(cut);
    options.push({
      mode: "sever",
      label: OFFERING_LABEL.sever,
      available: true,
      detail: `${ends ? "Ends" : "Halves"} ${nameOf(cut.id)} on you: ${saved} less damage to come.`,
    });
  } else {
    options.push({ mode: "sever", label: OFFERING_LABEL.sever, available: false, detail: "No curse is running on you." });
  }

  if (feed) {
    const rites = mine.vows.includes("long_burn") ? VOW_LONG_BURN_RITES : 1;
    const rival = players.find((p) => p.gamePlayerId === feed.targetId)?.username ?? "a rival";
    let added = 0;
    for (let i = 0; i < rites; i++) added += stokeAdds({ ...feed, duration: feed.duration + i });
    options.push({
      mode: "stoke",
      label: OFFERING_LABEL.stoke,
      available: true,
      detail: `${nameOf(feed.id)} on ${rival} runs ${rites === 1 ? "1 more rite" : `${rites} more rites`}: +${added} damage.`,
    });
  } else {
    options.push({ mode: "stoke", label: OFFERING_LABEL.stoke, available: false, detail: "None of your curses is running on a rival." });
  }
  return options;
}

export interface SpendView {
  /** Corruption this rite: what you hold plus fuel from your offering. */
  own: number;
  /** What you may still borrow. */
  credit: number;
  /** own + credit: the most the sealed cards may cost. */
  limit: number;
  /** Corruption left unspent (never below zero). */
  left: number;
  /** Corruption this selection borrows. */
  borrowing: number;
  /** Debt after this selection. */
  owedAfter: number;
  /** HP the debt takes when this rite ends, if nothing more is paid. */
  bleed: number;
}

export function spendView(me: PlayerState | null | undefined, offering: OfferingChoice | null, cost: number): SpendView {
  const mine = extrasOf(me);
  const owed = mine.debt?.points ?? 0;
  const fuel = offering?.mode === "fuel" ? fuelGain(me) : 0;
  const own = Math.min((me?.currentEnergy ?? 0) + fuel, MAX_ENERGY);
  const credit = Math.max(0, DEBT_LIMIT - owed);
  const borrowing = Math.max(0, cost - own);
  const left = Math.max(0, own - cost);
  // Unspent corruption pays debt first when the rite ends.
  const owedAfter = Math.max(0, owed + borrowing - left);
  return {
    own,
    credit,
    limit: own + credit,
    left,
    borrowing,
    owedAfter,
    bleed: owedAfter > 0 ? debtBleed(owedAfter, mine.debt?.rites ?? 0, mine.vows.includes("forgiven")) : 0,
  };
}

/** One line on borrowing or on a debt still open; null when there is neither. */
export function debtLine(view: SpendView, owedNow: number): string | null {
  if (view.borrowing > 0) {
    return `Borrowing ${view.borrowing} corruption. It bleeds ${view.bleed} HP when this rite ends, and more every rite you still owe.`;
  }
  if (owedNow > 0) {
    return view.owedAfter === 0
      ? `You owe ${owedNow}. The corruption you are leaving unspent pays it off.`
      : `You owe ${owedNow}. Unspent corruption pays it; what is left bleeds ${view.bleed} HP when this rite ends.`;
  }
  return null;
}

export type PactStanding =
  | { kind: "partner"; ritesLeft: number }
  | { kind: "theyAsk" }
  | { kind: "youAsked" }
  | { kind: "open" }
  | { kind: "closed"; why: string };

/** Where a pact with this rival stands, from your seat. */
export function pactStanding(me: PlayerState, rival: PlayerState, players: readonly PlayerState[], round: number): PactStanding {
  const mine = extrasOf(me);
  const theirs = extrasOf(rival);
  if (mine.pact?.partnerId === rival.gamePlayerId) return { kind: "partner", ritesLeft: Math.max(0, mine.pact.untilRound - round + 1) };
  if (mine.oathbreaker) return { kind: "closed", why: "You broke a pact. No one will bind themselves to you again." };
  if (theirs.oathbreaker) return { kind: "closed", why: "An oathbreaker. No pact." };
  if (mine.pact) return { kind: "closed", why: "You are already bound." };
  if (theirs.pact) return { kind: "closed", why: "Already bound to another." };
  const alive = players.filter((p) => p.isAlive).length;
  if (!canPact(mine, theirs, alive)) return { kind: "closed", why: "No pacts when only two remain." };
  if (mine.pactOffersFrom.includes(rival.gamePlayerId)) return { kind: "theyAsk" };
  if (mine.pactOfferTo === rival.gamePlayerId) return { kind: "youAsked" };
  return { kind: "open" };
}

/* ─── What the rite's extras did, in words ─────────────────────── */

export type RiteNoteTone = "void" | "debt" | "pact" | "vow" | "betray";

export interface RiteNote {
  id: string;
  round: number;
  tone: RiteNoteTone;
  text: string;
  /** The viewer is part of it. */
  mine: boolean;
}

export interface RiteLogEntry {
  id?: string;
  player_id: string;
  action_type: string;
  action_data?: Record<string, any> | null;
  round_number: number;
}

const NOTE_TYPES = new Set(["offering", "debt", "vow", "pact", "betrayal"]);

/**
 * The lines the tally and the battle log show for offerings, debt, vows and
 * pacts. A pact that was only offered is shown to its two players alone.
 */
export function riteNotes(entries: readonly RiteLogEntry[], players: readonly PlayerState[], viewerId?: string | null): RiteNote[] {
  const bySeat = new Map(players.map((p) => [p.gamePlayerId, p] as const));
  const me = players.find((p) => p.id === viewerId)?.gamePlayerId;
  const name = (rowId: unknown) => (rowId === me ? "you" : bySeat.get(String(rowId))?.username ?? "someone");
  const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const notes: RiteNote[] = [];
  const struck = new Set<string>();

  entries.forEach((entry, i) => {
    if (!NOTE_TYPES.has(entry.action_type)) return;
    const d = entry.action_data ?? {};
    const who = entry.player_id;
    const mine = who === me;
    const subject = cap(name(who));
    const their = mine ? "your" : "their";
    const push = (tone: RiteNoteTone, text: string, involvesMe = mine) =>
      notes.push({ id: entry.id ?? `${entry.round_number}-${i}`, round: entry.round_number, tone, text, mine: involvesMe });

    if (entry.action_type === "offering") {
      const card = d.cardName ?? "a card";
      const curse = CARD_MAP[d.curseCardId ?? ""]?.name ?? "a curse";
      const fellBack = d.asked && d.asked !== d.mode ? ` Nothing was left to ${d.asked}, so it burned as fuel.` : "";
      if (d.mode === "sever") {
        push("void", `${subject} gave ${card} to the void and ${d.ended ? "ended" : "halved"} ${curse}: ${d.value} damage avoided.`);
      } else if (d.mode === "stoke") {
        const on = name(d.curseOn);
        push("void", `${subject} gave ${card} to the void and stoked ${curse} on ${on}: +${d.value} damage.`, mine || d.curseOn === me);
      } else {
        push("void", `${subject} gave ${card} to the void: +${d.value} corruption.${fellBack}`);
      }
    } else if (entry.action_type === "debt") {
      if (d.kind === "borrowed") push("debt", `${subject} borrowed ${d.borrowed} corruption.`);
      else if (d.kind === "cleared") push("debt", `${subject} paid off ${their} debt.`);
      else if (d.kind === "bled") push("debt", `${mine ? "Your" : `${subject}'s`} debt bled ${d.bleed} HP. ${d.owed} still owed.`);
    } else if (entry.action_type === "vow") {
      push("vow", `${subject} swore the ${d.name ?? "a vow"}.`);
    } else if (entry.action_type === "betrayal") {
      push("betray", `${subject} betrayed ${name(d.partner)}. The pact is broken.`, mine || d.partner === me);
    } else if (entry.action_type === "pact") {
      const involvesMe = mine || d.partner === me;
      if (d.kind === "struck") {
        const pair = [who, String(d.partner)].sort().join("+") + `@${entry.round_number}`;
        if (struck.has(pair)) return;
        struck.add(pair);
        push("pact", `${subject} and ${name(d.partner)} struck a pact for ${d.rites ?? 3} rites.`, involvesMe);
      } else if (d.kind === "offered" && involvesMe) {
        push("pact", mine ? `You offered ${name(d.partner)} a pact. It stands for one rite.` : `${subject} offers you a pact. Ask back this rite and it is struck.`, true);
      }
    }
  });
  return notes;
}

/** A rite's notes with the viewer's own first. */
export function notesForRite(notes: readonly RiteNote[], round: number): RiteNote[] {
  const own = notes.filter((n) => n.round === round);
  return [...own.filter((n) => n.mine), ...own.filter((n) => !n.mine)];
}

export const NOTE_COLOR: Record<RiteNoteTone, string> = {
  void: "oklch(0.78 0.14 300)",
  debt: "oklch(0.8 0.17 45)",
  pact: "oklch(0.82 0.11 200)",
  vow: "oklch(0.84 0.14 85)",
  betray: "oklch(0.74 0.21 25)",
};
