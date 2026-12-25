/**
 * Rite flow — where a player is in a rite, and the words that say so.
 *
 * A rite has three beats and the board shows them as a rail:
 *
 *   Pick      everyone chooses cards in secret and seals
 *   Reveal    the sealed cards are shown one by one and land
 *   Compound  everything already in play ticks; the rite's cost is tallied
 *
 * Everything here is pure, so the copy and the rules for when a tip shows
 * are tested without a browser.
 */

import { CARD_MAP } from "@shared/cardData";
import { hubrisPlayerIds } from "@shared/gameTypes";
import type { CardDefinition, LockedPlay, PlayerState } from "@shared/gameTypes";
import { leadEffect, resolveEffectTargets } from "./compound";

export type RitePhase = "pick" | "sealed" | "reveal" | "tally" | "out";

export const RAIL_STEPS = ["Pick", "Reveal", "Compound"] as const;

/** Which rail step is lit for a phase. */
export function railIndex(phase: RitePhase): number {
  if (phase === "reveal") return 1;
  if (phase === "tally") return 2;
  return 0;
}

export function ritePhase(s: {
  /** The reveal is on screen. */
  revealing: boolean;
  /** The tally is on screen. */
  tallying: boolean;
  /** The server is resolving (plays sealed, reveal not started here yet). */
  serverResolving: boolean;
  hasLockedIn: boolean;
  isAlive: boolean;
}): RitePhase {
  if (s.tallying) return "tally";
  if (s.revealing) return "reveal";
  if (!s.isAlive) return "out";
  if (s.hasLockedIn || s.serverResolving) return "sealed";
  return "pick";
}

/* ─── The prompt: one headline, one short line under it ───────────── */

export interface PromptContext {
  phase: RitePhase;
  selectedCount: number;
  needsTarget: boolean;
  canAffordAny: boolean;
  energy: number;
  /** Corruption left after the current selection. */
  energyLeft: number;
  /** Corruption the current selection borrows. */
  borrowing?: number;
  /** Something besides cards is ready to seal: an offering, a pact asked for. */
  extrasReady?: boolean;
  /** Names of living players who have not sealed yet (not counting you). */
  waitingOn: readonly string[];
  /** More than one possible victim (cards need aiming). */
  manyFoes: boolean;
}

export interface Prompt {
  headline: string;
  hint: string;
  /** act = your move, warn = needs fixing before you can seal, wait = nothing to do. */
  tone: "act" | "warn" | "wait";
}

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]} and ${names.length - 1} others`;
}

export function promptFor(c: PromptContext): Prompt {
  switch (c.phase) {
    case "out":
      return { headline: "You have fallen", hint: "The rite goes on without you.", tone: "wait" };
    case "reveal":
      return { headline: "Reveal", hint: "Sealed cards land one by one.", tone: "wait" };
    case "tally":
      return { headline: "Compound", hint: "What this rite cost.", tone: "wait" };
    case "sealed":
      return {
        headline: "Sealed",
        hint: c.waitingOn.length ? `Waiting for ${listNames(c.waitingOn)}.` : "Revealing…",
        tone: "wait",
      };
    case "pick":
      if (c.needsTarget) {
        return { headline: "Choose who suffers", hint: "Tap a fighter above.", tone: "warn" };
      }
      if (c.selectedCount > 0) {
        return {
          headline: `${c.selectedCount} ${c.selectedCount === 1 ? "sin" : "sins"} ready`,
          hint: c.borrowing ? `Borrowing ${c.borrowing} corruption. Seal, or take a card back.` : `${c.energyLeft} corruption left. Seal, or add more.`,
          tone: "act",
        };
      }
      if (c.extrasReady) {
        return { headline: "Ready to seal", hint: `${c.energyLeft} corruption left. Seal, or add cards.`, tone: "act" };
      }
      if (!c.canAffordAny) {
        return {
          headline: "Nothing you can afford",
          hint: `Abstain to carry your ${c.energy} corruption forward.`,
          tone: "act",
        };
      }
      return {
        headline: "Pick your sins",
        hint: `${c.energy} corruption to spend.`,
        tone: "act",
      };
  }
}

/* ─── The guide: one teaching line for new players ─────────────────── */

export interface GuideContext extends PromptContext {
  round: number;
  hpPercent: number;
  /** Something is already compounding on anyone. */
  anythingCompounding: boolean;
  /** One line on the player's own passive, if known. */
  passive?: string;
  /** A vow can be sworn right now. */
  vowOpen?: boolean;
  /** A rival's pact offer is waiting for an answer. */
  pactOffered?: boolean;
  /** Pacts exist in this game (more than two players alive). */
  pactsPossible?: boolean;
}

export interface GuideTip {
  id: string;
  text: string;
}

interface TipRule extends GuideTip {
  /** Shown at most once ever (the rest are tied to a rite and can't repeat). */
  once?: boolean;
  when: (c: GuideContext) => boolean;
}

/** In priority order: the first rule that matches is the tip. */
const TIPS: TipRule[] = [
  {
    id: "target",
    text: "This card needs a victim. Tap one of the fighters above.",
    when: (c) => c.phase === "pick" && c.needsTarget && c.round <= 3,
  },
  {
    id: "r1-pick",
    text: "Tap a card to play it. The bars on a card are what it does each rite: it keeps hitting after you play it.",
    when: (c) => c.round === 1 && c.phase === "pick" && c.selectedCount === 0 && c.canAffordAny,
  },
  {
    id: "r1-picked",
    text: "Striped bars on the fighters show what your pick adds. Play more if you can pay for them, then seal.",
    when: (c) => c.round === 1 && c.phase === "pick" && c.selectedCount > 0,
  },
  {
    id: "r1-sealed",
    text: "Everyone picks in secret. Once all are sealed, the cards are revealed together.",
    when: (c) => c.round === 1 && c.phase === "sealed",
  },
  {
    id: "r1-reveal",
    text: "Each card lands now, then again at the end of every rite. The bars show how it grows.",
    when: (c) => c.round <= 2 && c.phase === "reveal",
  },
  {
    id: "r1-tally",
    text: "That is what the rite cost. The bars beside each fighter are what is still coming.",
    when: (c) => c.round <= 2 && c.phase === "tally",
  },
  {
    id: "vow-open",
    once: true,
    text: "A vow is waiting. Tap Swear a vow and pick one of three boons: it is yours for the rest of the game.",
    when: (c) => c.phase === "pick" && !!c.vowOpen && c.round >= 2,
  },
  {
    id: "pact-offered",
    once: true,
    text: "A rival offers you a pact. Tap Pact and accept: you both gain corruption every rite and your area cards pass over each other.",
    when: (c) => c.phase === "pick" && !!c.pactOffered,
  },
  {
    id: "borrowing",
    once: true,
    text: "You are sealing more than you hold. The difference is a debt: it bleeds HP at the end of every rite until corruption you leave unspent pays it back.",
    when: (c) => c.phase === "pick" && (c.borrowing ?? 0) > 0,
  },
  {
    id: "cant-afford",
    once: true,
    text: "Corruption you don't spend carries over, so abstaining sets up a bigger play.",
    when: (c) => c.phase === "pick" && !c.canAffordAny && c.selectedCount === 0,
  },
  {
    id: "r2-pick",
    text: "Last rite's cards are still working. Each fighter's bars show what lands on them now and over the next three rites.",
    when: (c) => c.round === 2 && c.phase === "pick" && c.selectedCount === 0 && c.anythingCompounding,
  },
  {
    id: "r2-passive",
    text: "",
    when: (c) => c.round === 2 && c.phase === "pick" && c.selectedCount > 0 && !!c.passive,
  },
  {
    id: "r3-energy",
    text: "You gain 1 corruption each rite, up to 7. Cheap cards early compound longest.",
    when: (c) => c.round === 3 && c.phase === "pick" && c.selectedCount === 0,
  },
  {
    id: "low-hp",
    once: true,
    text: "You are close to death. Mend and Ward cards compound too.",
    when: (c) => c.phase === "pick" && c.hpPercent > 0 && c.hpPercent <= 30,
  },
  {
    id: "doubled",
    once: true,
    text: "Rite 16 doubled every affliction already in play. New ones are not doubled.",
    when: (c) => c.round >= 16 && c.round < 19 && c.phase === "pick",
  },
  {
    id: "reckoning",
    once: true,
    text: "Rite 20 is the Final Reckoning: every card still in hand is played at once.",
    when: (c) => c.round >= 19 && c.phase === "pick",
  },
  {
    id: "offer",
    once: true,
    text: "Once a rite you can give a card to the void: for corruption now, to halve the worst curse on you, or to make one of your curses burn longer.",
    when: (c) => c.round >= 4 && c.round <= 9 && c.phase === "pick" && c.selectedCount === 0,
  },
  {
    id: "pact",
    once: true,
    text: "Pacts: ask a rival. If they ask back, you are bound for three rites, each gaining 1 corruption a rite. Aim a card at your partner and you betray them.",
    when: (c) => c.round >= 5 && c.round <= 12 && c.phase === "pick" && !!c.pactsPossible && c.selectedCount === 0,
  },
];

/** The ids that are shown at most once, for the caller to remember. */
export const ONE_TIME_TIPS: ReadonlySet<string> = new Set(TIPS.filter((t) => t.once).map((t) => t.id));

/** The teaching line for this moment, or null when there is nothing to add. */
export function guideTip(c: GuideContext, seen: ReadonlySet<string> = new Set()): GuideTip | null {
  for (const rule of TIPS) {
    if (rule.once && seen.has(rule.id)) continue;
    if (!rule.when(c)) continue;
    if (rule.id === "r2-passive") return { id: rule.id, text: `Your sin works on its own: ${c.passive}` };
    return { id: rule.id, text: rule.text };
  }
  return null;
}

/* ─── The reveal: who played what on whom ──────────────────────────── */

/** Sealed cards in the order the engine resolves them (passes dropped). */
export function orderPlays(plays: readonly LockedPlay[], players: readonly PlayerState[]): LockedPlay[] {
  const byId = new Map(players.map((p) => [p.id, p]));
  return plays
    .filter((p) => !("pass" in p) && !!p.cardId && !!CARD_MAP[p.cardId])
    .sort((a, b) => {
      if (!!a.skipQueue !== !!b.skipQueue) return a.skipQueue ? -1 : 1;
      const pa = byId.get(a.playerId);
      const pb = byId.get(b.playerId);
      const hp = (pa?.currentHp ?? 999) - (pb?.currentHp ?? 999);
      if (hp) return hp;
      const seat = (pa?.seatIndex ?? 999) - (pb?.seatIndex ?? 999);
      if (seat) return seat;
      return (CARD_MAP[a.cardId]?.cost ?? 0) - (CARD_MAP[b.cardId]?.cost ?? 0);
    });
}

export interface PlayStory {
  card: CardDefinition;
  caster?: PlayerState;
  /** Everyone the card's lead effect lands on. */
  targets: PlayerState[];
  /** "you", a name, "everyone", "themself"… as it reads after "on". */
  targetLabel: string;
  /** Does the lead effect land on the viewer? */
  hitsViewer: boolean;
}

/** The casters whose cards land amplified by Pride's HUBRIS this rite. */
export function hubrisCasters(plays: readonly LockedPlay[], players: readonly PlayerState[]): Set<string> {
  return hubrisPlayerIds(
    plays.filter((p) => !("pass" in p) && !!p.cardId),
    (cardId) => CARD_MAP[cardId]?.cost,
    (playerId) => players.find((p) => p.id === playerId)?.chosenSin
  );
}

/** One sealed card as a sentence: caster, card, and who it lands on. */
export function describePlay(
  play: LockedPlay,
  players: readonly PlayerState[],
  viewerId?: string
): PlayStory | null {
  const card = CARD_MAP[play.cardId];
  if (!card) return null;
  const caster = players.find((p) => p.id === play.playerId);
  const lead = leadEffect(card);
  const targets = caster && lead ? resolveEffectTargets(lead, caster, players, play.targetPlayerId, true) : [];
  const name = (p: PlayerState) => (p.id === viewerId ? "you" : p.username);
  let targetLabel: string;
  if (!lead || targets.length === 0) targetLabel = "no one";
  else if (lead.targetMode === "self") targetLabel = caster?.id === viewerId ? "yourself" : "themself";
  else if (lead.targetMode === "aoe" && targets.length > 1) targetLabel = "everyone else";
  else targetLabel = targets.map(name).join(" and ");
  return { card, caster, targets, targetLabel, hitsViewer: targets.some((t) => t.id === viewerId) };
}

/* ─── The tally: what the rite cost each fighter ───────────────────── */

export interface TallyRow {
  id: string;
  username: string;
  before: number;
  after: number;
  delta: number;
  fell: boolean;
}

/** HP before and after a rite, in table order with the viewer first. */
export function tallyRows(
  before: readonly PlayerState[],
  after: readonly PlayerState[],
  viewerId?: string
): TallyRow[] {
  const prev = new Map(before.map((p) => [p.id, p]));
  return after
    .filter((p) => prev.get(p.id)?.isAlive ?? p.isAlive)
    .map((p) => {
      const was = prev.get(p.id)?.currentHp ?? p.currentHp;
      const now = Math.max(0, p.currentHp);
      return { id: p.id, username: p.username, before: was, after: now, delta: now - was, fell: !p.isAlive };
    })
    .sort((a, b) => (a.id === viewerId ? -1 : b.id === viewerId ? 1 : 0));
}
