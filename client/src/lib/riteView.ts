/**
 * What the board says about the OFFERING, DEBT, VOWS, ALLIANCE and BACKSTAB.
 * Pure, so the numbers and the words are tested without a browser.
 */

import { aimsDamageAt } from "@shared/riteEngine";
import type { PendingRules } from "./compound";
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
  VOW_KINDLING_FUEL,
  VOWS,
  VOW_LONG_BURN_RITES,
  JOINT_MULT,
  PACT_RITES,
  VOW_MALICE_MULT,
  honourHeal,
  vengeanceMult,
  allianceStack,
  backstabDrain,
  canPact,
  debtBleed,
  emptySeatExtras,
  ritesAllied,
  type SeatExtras,
  type VowId,
} from "@shared/riteRules";
import { OFFERING_FUEL } from "@shared/offering";

const NO_EXTRAS: SeatExtras = emptySeatExtras();
export const extrasOf = (p: PlayerState | null | undefined): SeatExtras => p?.extras ?? NO_EXTRAS;

/** Corruption a fuel offering gives this player. */
export function fuelGain(me: PlayerState | null | undefined): number {
  return extrasOf(me).vows.includes("kindling") ? VOW_KINDLING_FUEL : OFFERING_FUEL;
}

export interface OfferingOption {
  mode: OfferingMode;
  /** What you get, in plain words. */
  label: string;
  /** The size of it, right now: "+1", "−32". Empty when there is nothing to act on. */
  tag: string;
  /** False when there is nothing for this use to act on. */
  available: boolean;
  /** One line: what it does right now, with the numbers. */
  detail: string;
  /** The choice as a glowing label, once made. */
  rune: string;
  /** What the card is traded for, as it reads after "for". */
  buys: string;
}

/** The three things a sacrificed card can buy, as they stand for this player right now. */
export function offeringOptions(me: PlayerState, players: readonly PlayerState[], effects: readonly ActiveEffect[]): OfferingOption[] {
  const mine = extrasOf(me);
  const curses = effects.map(curseFromEffect);
  const alive = new Set(players.filter((p) => p.isAlive).map((p) => p.gamePlayerId));
  const cut = severTarget(curses, me.gamePlayerId);
  const feed = stokeTarget(curses, me.gamePlayerId, alive);
  const nameOf = (effectId: string) => CARD_MAP[effects.find((e) => e.id === effectId)?.cardId ?? ""]?.name ?? "A curse";
  const fuel = fuelGain(me);
  const now = me.currentEnergy;
  const then = Math.min(now + fuel, MAX_ENERGY);

  const options: OfferingOption[] = [
    {
      mode: "fuel",
      label: "Gain corruption",
      tag: `+${fuel}`,
      available: true,
      detail: then === now ? `You already hold ${MAX_ENERGY}, the most you can.` : `You can spend ${then} this rite instead of ${now}.`,
      rune: `Gain ${fuel} corruption`,
      buys: `+${fuel} corruption`,
    },
  ];

  if (cut) {
    const ends = mine.vows.includes("clean_cut");
    const coming = curseRemaining(cut);
    const saved = ends ? coming : severSaves(cut);
    options.push({
      mode: "sever",
      label: ends ? "End a curse on you" : "Halve a curse on you",
      tag: `−${saved}`,
      available: true,
      detail: `${nameOf(cut.id)} still has ${coming} damage to deal you. ${ends ? "It stops now." : `That drops to ${coming - saved}.`}`,
      rune: ends ? "End a curse" : "Halve a curse",
      buys: `${saved} less damage to you`,
    });
  } else {
    options.push({ mode: "sever", label: "Halve a curse on you", tag: "", available: false, detail: "Nothing is hurting you over time right now.", rune: "", buys: "" });
  }

  if (feed) {
    const rites = mine.vows.includes("long_burn") ? VOW_LONG_BURN_RITES : 1;
    const rival = players.find((p) => p.gamePlayerId === feed.targetId)?.username ?? "a rival";
    let added = 0;
    for (let i = 0; i < rites; i++) added += stokeAdds({ ...feed, duration: feed.duration + i });
    options.push({
      mode: "stoke",
      label: "Extend a curse on a rival",
      tag: `+${added}`,
      available: true,
      detail: `${nameOf(feed.id)} hits ${rival} ${rites === 1 ? "one more time" : `${rites} more times`}, for ${added} extra damage.`,
      rune: "Extend a curse",
      buys: `${added} more damage to ${rival}`,
    });
  } else {
    options.push({ mode: "stoke", label: "Extend a curse on a rival", tag: "", available: false, detail: "None of your cards is hurting a rival over time right now.", rune: "", buys: "" });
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
    return `${view.borrowing} more than you have. The debt costs ${view.bleed} HP this rite, and more each rite until it is paid.`;
  }
  if (owedNow > 0) {
    return view.owedAfter === 0
      ? `You owe ${owedNow} corruption. What you leave unspent this rite pays it off.`
      : `You owe ${owedNow} corruption. Leave some unspent to pay it, or lose ${view.bleed} HP this rite.`;
  }
  return null;
}

export type PactStanding =
  | { kind: "partner"; ritesLeft: number; held: number; stack: number; heal: number }
  | { kind: "theyAsk" }
  | { kind: "youAsked" }
  | { kind: "open" }
  | { kind: "closed"; why: string };

/** Where an alliance with this rival stands, from your seat. */
export function pactStanding(me: PlayerState, rival: PlayerState, players: readonly PlayerState[], round: number): PactStanding {
  const mine = extrasOf(me);
  const theirs = extrasOf(rival);
  if (mine.pact?.partnerId === rival.gamePlayerId) {
    const held = ritesAllied(mine.pact, round);
    return { kind: "partner", ritesLeft: Math.max(0, mine.pact.untilRound - round + 1), held, stack: allianceStack(held), heal: honourHeal(held) };
  }
  if (mine.oathbreaker) return { kind: "closed", why: "You are a Traitor. No one will ally with you again." };
  if (theirs.oathbreaker) return { kind: "closed", why: "A Traitor. No alliance." };
  if (mine.pact) return { kind: "closed", why: "You already have an ally." };
  if (theirs.pact) return { kind: "closed", why: "Already has an ally." };
  const alive = players.filter((p) => p.isAlive).length;
  if (!canPact(mine, theirs, alive)) return { kind: "closed", why: "No alliances when only two remain." };
  if (mine.pactOffersFrom.includes(rival.gamePlayerId)) return { kind: "theyAsk" };
  if (mine.pactOfferTo === rival.gamePlayerId) return { kind: "youAsked" };
  return { kind: "open" };
}

/** "+25%": what two allies gain by aiming at the same rival. */
export const JOINT_LABEL = `+${Math.round((JOINT_MULT - 1) * 100)}%`;

/** The seat you are allied with, if any. */
export function allyOf(me: PlayerState | null | undefined, players: readonly PlayerState[]): PlayerState | undefined {
  const id = me && extrasOf(me).pact?.partnerId;
  return id ? players.find((p) => p.gamePlayerId === id && p.isAlive) : undefined;
}

/**
 * The rival your ally has sealed a damage card against. Allies see each
 * other's aim, so they can strike together. A card aimed at you is not shown.
 */
export function allyAim(me: PlayerState | null | undefined, players: readonly PlayerState[], round: number): PlayerState | null {
  const ally = allyOf(me, players);
  if (!me || !ally || !ally.hasLockedIn || ritesAllied(extrasOf(me).pact, round) < 1) return null;
  return players.find((p) => p.isAlive && p.id !== me.id && p.id !== ally.id && ally.lockedCards.some((play) => aimsDamageAt(play, p.id))) ?? null;
}

/**
 * What the alliance rules add to the forecast of your picks, so the bars show
 * what will really land. The same numbers as `revealBase` in the engine.
 */
export function pendingRules(
  me: PlayerState,
  players: readonly PlayerState[],
  round: number,
  myAims: readonly string[],
  ending: null | "part" | "backstab",
): PendingRules {
  const mine = extrasOf(me);
  const ally = ritesAllied(mine.pact, round) >= 1 ? allyOf(me, players) : undefined;
  const stabs = !!ally && (ending === "backstab" || myAims.includes(ally.id));
  const joint = ally && !stabs && ending !== "part" ? allyAim(me, players, round)?.id : undefined;
  const stack = allianceStack(ritesAllied(mine.pact, round));
  const heal = honourHeal(ritesAllied(mine.pact, round));
  return {
    spareId: stabs || ending === "part" ? undefined : ally?.id,
    boost: (id) => {
      const seat = players.find((p) => p.id === id)?.gamePlayerId ?? "";
      const since = mine.betrayedAt?.[seat];
      return (
        (mine.vows.includes("malice") ? VOW_MALICE_MULT : 1) *
        (since === undefined ? 1 : vengeanceMult(round - since)) *
        (id === joint && myAims.includes(id) ? JOINT_MULT : 1)
      );
    },
    extra: !ally
      ? []
      : stabs
        ? [{ playerId: ally.id, type: "damage", value: stack }, { playerId: me.id, type: "heal_gain", value: backstabDrain(stack) }]
        : ending === "part"
          ? [{ playerId: ally.id, type: "heal_gain", value: heal }, { playerId: me.id, type: "heal_gain", value: heal }]
          : [],
  };
}

/** What will be sealed besides cards, as one sentence. Null when there is nothing. */
export function extrasLine(cardName: string | undefined, buys: string | undefined, allyName: string | undefined, part?: { name: string; heal: number } | null): string | null {
  const parts = [
    cardName && buys ? `sacrifice ${cardName} for ${buys}` : "",
    allyName ? `ask ${allyName} to ally with you` : "",
    part ? `part from ${part.name} in peace: +${part.heal} HP each` : "",
  ].filter(Boolean);
  return parts.length ? `You will ${parts.join(" and ")}.` : null;
}

/** What a backstab does right now, said before the seal. */
export function backstabLine(allyName: string, stack: number): string {
  return `You backstab ${allyName}: ${stack} damage through ward, and you drain ${backstabDrain(stack)}. No one will ally with you again.`;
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
  /** What it did, as a glowing label ("+1 corruption"), and whose sin lights it. */
  rune: string;
  sin?: string | null;
  /** Who and what, next to the rune. */
  who: string;
  /** An alliance made, kept or broken: the moment the board stops for. */
  moment?: { kind: "allied" | "honoured" | "backstab" | "joint"; a: string; b: string; stack?: number; drained?: number; mutual?: boolean; heal?: number; on?: string };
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
 * alliances. An alliance only asked for is shown to its two players alone.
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
    const sin = bySeat.get(who)?.chosenSin;
    const push = (tone: RiteNoteTone, rune: string, by: string, text: string, involvesMe = mine, moment?: RiteNote["moment"]) =>
      notes.push({ moment, id: entry.id ?? `${entry.round_number}-${i}`, round: entry.round_number, tone, text, mine: involvesMe, rune, sin, who: by });

    if (entry.action_type === "offering") {
      const card = d.cardName ?? "a card";
      const curse = CARD_MAP[d.curseCardId ?? ""]?.name ?? "a curse";
      const fellBack = d.asked && d.asked !== d.mode ? ` No curse was left to ${d.asked === "sever" ? "halve" : "extend"}, so it gave corruption instead.` : "";
      if (d.mode === "sever") {
        push("void", d.ended ? "Curse ended" : "Curse halved", `${subject} sacrificed ${card}`, `${subject} sacrificed ${card} and ${d.ended ? "ended" : "halved"} ${curse}: ${d.value} damage avoided.`);
      } else if (d.mode === "stoke") {
        const on = name(d.curseOn);
        push("void", `+${d.value} damage`, `${subject} extended ${curse}`, `${subject} sacrificed ${card} and extended ${curse} on ${on}: +${d.value} damage.`, mine || d.curseOn === me);
      } else {
        push("void", `+${d.value} corruption`, `${subject} sacrificed ${card}`, `${subject} sacrificed ${card}: +${d.value} corruption.${fellBack}`);
      }
    } else if (entry.action_type === "debt") {
      if (d.kind === "borrowed") push("debt", "In debt", `${subject} borrowed ${d.borrowed}`, `${subject} borrowed ${d.borrowed} corruption.`);
      else if (d.kind === "cleared") push("debt", "Debt paid", subject, `${subject} paid off ${their} debt.`);
      else if (d.kind === "bled") push("debt", `−${d.bleed} HP`, `${mine ? "Your" : `${subject}'s`} debt`, `${mine ? "Your" : `${subject}'s`} debt bled ${d.bleed} HP. ${d.owed} still owed.`);
    } else if (entry.action_type === "vow") {
      push("vow", VOWS[d.vow as VowId]?.perk ?? "New power", `${subject} took a vow`, `${subject} swore the ${d.name ?? "a vow"}.`);
    } else if (entry.action_type === "betrayal") {
      const on = name(d.partner);
      const stack = Number(d.stack ?? 0);
      const pair = `stab${[who, String(d.partner)].sort().join("+")}@${entry.round_number}`;
      if (d.mutual) {
        if (struck.has(pair)) return;
        struck.add(pair);
      }
      const drained = d.drained ? ` ${subject} drained ${d.drained} HP.` : "";
      push(
        "betray",
        stack ? `Backstab −${stack} HP` : "Backstab",
        d.mutual ? `${subject} and ${on} stabbed each other` : `${subject} backstabbed ${on}`,
        d.mutual ? `${subject} and ${on} backstabbed each other in the same rite: ${stack} damage each.` : `${subject} backstabbed ${on}${stack ? ` for the whole stack: ${stack} damage.` : "."}${drained} ${mine ? "You are" : "They are"} a Traitor now.`,
        mine || d.partner === me,
        { kind: "backstab", a: who, b: String(d.partner), stack, drained: Number(d.drained ?? 0), mutual: !!d.mutual },
      );
    } else if (entry.action_type === "pact") {
      const involvesMe = mine || d.partner === me;
      if (d.kind === "struck") {
        const pair = [who, String(d.partner)].sort().join("+") + `@${entry.round_number}`;
        if (struck.has(pair)) return;
        struck.add(pair);
        push("pact", "Allied", `${subject} and ${name(d.partner)}`, `${subject} and ${name(d.partner)} are allies. ${involvesMe ? "Your" : "Their"} trust compounds for up to ${d.rites ?? PACT_RITES} rites.`, involvesMe, { kind: "allied", a: who, b: String(d.partner) });
      } else if (d.kind === "honoured") {
        const pair = `kept${[who, String(d.partner)].sort().join("+")}@${entry.round_number}`;
        if (struck.has(pair)) return;
        struck.add(pair);
        const heal = Number(d.heal ?? 0);
        push(
          "pact",
          heal ? `+${heal} HP` : "Parted",
          d.early ? `${subject} parted from ${name(d.partner)}` : `${subject} and ${name(d.partner)} kept faith`,
          d.early ? `${subject} parted from ${name(d.partner)} in peace${heal ? `: +${heal} HP each.` : "."}` : `${subject} and ${name(d.partner)} kept faith to the end: +${heal} HP each.`,
          involvesMe,
          { kind: "honoured", a: who, b: String(d.partner), heal },
        );
      } else if (d.kind === "joint") {
        const on = name(d.on);
        push("pact", `+${d.percent}% damage`, `${subject} and ${name(d.partner)} on ${on}`, `${subject} and ${name(d.partner)} struck ${on} together: +${d.percent}% damage.`, involvesMe || d.on === me, { kind: "joint", a: who, b: String(d.partner), on: String(d.on) });
      } else if (d.kind === "offered" && involvesMe) {
        push("pact", "Alliance offered", mine ? `You asked ${name(d.partner)}` : `${subject} asks you`, mine ? `You asked ${name(d.partner)} to ally with you. They have one rite to accept.` : `${subject} asks you to ally. Accept this rite and it starts.`, true);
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
