/**
 * Deck plans — a way to win, and what a deck needs to do it.
 *
 * A plan is a short list of roles ("12 growing curses, 5 to feed them, 5 to
 * keep you alive"). The deck builder shows how far each role is filled,
 * suggests the next cards, and can fill the rest.
 *
 * The ranking is a rule of thumb for building a sensible deck. It is not a
 * win-rate prediction, and the UI must not present it as one.
 */
import { MAX_ENERGY, type CardDefinition, type CardEffect, type EffectType } from "@shared/gameTypes";
import { effectTicks } from "./compound";
import { effectTotal } from "./cardText";

export const DECK_SIZE = 30;

export type PlanId = "strike" | "rot" | "feed" | "outlast" | "starve";

export interface PlanRole {
  name: string;
  /** Why the plan wants it, in one line. */
  why: string;
  /** How many cards of the 30 should do this. */
  want: number;
  match: (card: CardDefinition) => boolean;
}

export interface DeckPlan {
  id: PlanId;
  name: string;
  /** How this plan wins. */
  pitch: string;
  /** How to play it, once built. */
  play: string;
  /** First role = the heart of the plan. */
  roles: PlanRole[];
}

const hasType = (...types: EffectType[]) => (card: CardDefinition) => card.effects.some((e) => types.includes(e.type));

/** Takes HP off somebody else. */
export const isHarm = (e: CardEffect) => (e.type === "damage" || e.type === "heal_steal") && e.targetMode !== "self";
const hurts = (card: CardDefinition) => card.effects.some(isHarm);

/** A curse whose last tick is at least double its first. */
const grows = (card: CardDefinition) =>
  card.effects.some((e) => {
    if (!isHarm(e)) return false;
    const t = effectTicks(e, card.compoundPattern);
    return t[t.length - 1] >= 2 * t[0];
  });

const keepsAlive = hasType("shield_gain", "heal_gain", "heal_steal");
const refuels = hasType("energy_gain", "energy_regen", "draw_boost");
const PROTECT = (want: number): PlanRole => ({ name: "Staying alive", why: "Ward, mend or siphon, so you see the end", want, match: keepsAlive });
const REFUEL = (want: number): PlanRole => ({ name: "Fuel", why: "Corruption or cards, so you never stall", want, match: refuels });
const HURT = (want: number): PlanRole => ({ name: "Hurt", why: "Something has to finish them", want, match: hurts });

export const PLANS: DeckPlan[] = [
  {
    id: "strike",
    name: "Strike first",
    pitch: "Cheap hits, every rite, before their curses grow.",
    play: "Spend everything each rite. Aim at one rival until they fall.",
    roles: [
      { name: "Cheap hurt", why: "Costs 2 or less, so you can play several a rite", want: 14, match: (c) => c.cost <= 2 && hurts(c) },
      REFUEL(3),
      PROTECT(4),
    ],
  },
  {
    id: "rot",
    name: "Let it rot",
    pitch: "Plant curses that grow, then keep them alive.",
    play: "Start your curses early and stack them on one rival. The last ticks hurt most.",
    roles: [
      { name: "Growing curses", why: "Their last tick hits at least twice as hard as the first", want: 14, match: grows },
      { name: "Curse feeders", why: "Raise the worst curse on a rival", want: 5, match: hasType("affliction_amplify") },
      PROTECT(5),
    ],
  },
  {
    id: "feed",
    name: "Feed on them",
    pitch: "Every wound you deal closes one of yours.",
    play: "Siphon the rival with the most to give. You heal while they shrink.",
    roles: [
      { name: "Siphons", why: "Take HP or ward and hand it to you", want: 10, match: hasType("heal_steal", "shield_steal") },
      HURT(14),
      REFUEL(3),
    ],
  },
  {
    id: "outlast",
    name: "Outlast",
    pitch: "Sit behind ward and mending. Let them tire.",
    play: "Ward before the big ticks land. Win late, when they have nothing left.",
    roles: [
      { name: "Ward, mend", why: "Your wall", want: 13, match: hasType("shield_gain", "heal_gain") },
      HURT(10),
      REFUEL(4),
    ],
  },
  {
    id: "starve",
    name: "Starve them",
    pitch: "Take their corruption and cards. They can't play.",
    play: "Drain before they can afford their big card. A rival who can't act can't win.",
    roles: [
      { name: "Starvers", why: "Drain corruption, force discards, burn piles or lock them out", want: 11, match: hasType("energy_steal", "draw_reduction", "discard_burn", "energy_block", "heal_block", "shield_block") },
      HURT(13),
      PROTECT(4),
    ],
  },
];

/** The plans a sin's cards can carry, best supported first. A role never asks for more than three quarters of what the sin has, so there is still a choice. */
export function plansForPool(pool: readonly CardDefinition[]): DeckPlan[] {
  return PLANS.map((plan) => {
    const have = plan.roles.map((r) => pool.filter(r.match).length);
    return {
      support: have[0] / plan.roles[0].want,
      plan: { ...plan, roles: plan.roles.map((r, i) => ({ ...r, want: Math.min(r.want, Math.ceil(have[i] * 0.75)) })).filter((r) => r.want > 0) },
    };
  })
    .filter((p) => p.support >= 1)
    .sort((a, b) => b.support - a.support)
    .slice(0, 4)
    .map((p) => p.plan);
}

export function roleProgress(plan: DeckPlan, deck: readonly CardDefinition[]) {
  return plan.roles.map((role) => ({ role, have: deck.filter(role.match).length }));
}

/** The plan a deck is closest to, once it has enough cards to say. */
export function leaningPlan(plans: readonly DeckPlan[], deck: readonly CardDefinition[]): DeckPlan | undefined {
  if (deck.length < 5) return undefined;
  const score = (p: DeckPlan) => {
    const wanted = p.roles.reduce((n, r) => n + r.want, 0);
    return roleProgress(p, deck).reduce((n, { role, have }) => n + Math.min(have, role.want), 0) / wanted;
  };
  return [...plans].sort((a, b) => score(b) - score(a))[0];
}

/** Rough worth of one point of each effect, against one point of damage. */
const WORTH: Record<EffectType, number> = {
  damage: 1, self_damage: -0.7, heal_gain: 0.8, heal_steal: 1.6, shield_gain: 0.8, shield_steal: 0.8,
  energy_gain: 7, energy_regen: 7, energy_steal: 8, heal_block: 12, shield_block: 12, energy_block: 14,
  affliction_amplify: 3, affliction_transfer: 20, discard_burn: 4, draw_boost: 8, draw_reduction: 8,
};
const SPREAD = { self: 1, single: 1, duo: 1.4, aoe: 1.6 } as const;

function worth(card: CardDefinition): number {
  const sum = card.effects.reduce((n, e) => n + effectTotal(e, card.compoundPattern) * WORTH[e.type] * SPREAD[e.targetMode], 0);
  return sum / (card.cost + 1.5);
}

/** How many cards of each cost a 30-card deck should hold at most. */
const curveCap = (cost: number) => (cost <= 1 ? 12 : cost === 2 ? 8 : cost === 3 ? 7 : 6);
const curveBand = (cost: number) => (cost <= 1 ? 0 : Math.min(cost, 4));

/** The next `count` cards for a plan, picked one at a time so each pick sees the last. */
export function suggestCards(plan: DeckPlan, pool: readonly CardDefinition[], deck: readonly CardDefinition[], count: number): CardDefinition[] {
  const picked: CardDefinition[] = [];
  const have = roleProgress(plan, deck).map((r) => r.have);
  const bands = [0, 0, 0, 0, 0];
  for (const c of deck) bands[curveBand(c.cost)]++;
  const inDeck = new Set(deck.map((c) => c.id));
  const left = pool.filter((c) => !inDeck.has(c.id)).map((card) => ({ card, worth: worth(card), roles: plan.roles.map((r) => r.match(card)) }));
  const best = Math.max(1, ...left.map((c) => c.worth));

  while (picked.length < count && left.length > 0) {
    let top = 0;
    let topScore = -Infinity;
    left.forEach((c, i) => {
      let score = c.worth / best;
      c.roles.forEach((fits, r) => {
        if (fits && have[r] < plan.roles[r].want) score += r === 0 ? 1 : 0.8;
      });
      if (bands[curveBand(c.card.cost)] >= curveCap(c.card.cost)) score -= 0.9;
      if (score > topScore) { topScore = score; top = i; }
    });
    const [next] = left.splice(top, 1);
    next.roles.forEach((fits, r) => { if (fits) have[r]++; });
    bands[curveBand(next.card.cost)]++;
    picked.push(next.card);
  }
  return picked;
}

/** The first role a card would help fill, or undefined if the plan has no need of it. */
export function roleFor(plan: DeckPlan, card: CardDefinition): PlanRole | undefined {
  return plan.roles.find((r) => r.match(card));
}

// ─── What the deck stacks ───────────────────────────────────

export interface StackRow {
  type: EffectType;
  cards: number;
  /** Every tick of every card with this effect, on one target each. */
  total: number;
}

/** Each effect in the deck, most cards first. */
export function deckStack(deck: readonly CardDefinition[]): StackRow[] {
  const rows: Partial<Record<EffectType, StackRow>> = {};
  for (const card of deck) {
    const seen: EffectType[] = [];
    for (const e of card.effects) {
      const row = (rows[e.type] ??= { type: e.type, cards: 0, total: 0 });
      if (!seen.includes(e.type)) { row.cards++; seen.push(e.type); }
      row.total += effectTotal(e, card.compoundPattern);
    }
  }
  return (Object.values(rows) as StackRow[]).sort((a, b) => b.cards - a.cards || b.total - a.total);
}

/** HP a set of cards takes off one rival, rite by rite. The rite you play a card lands its first two ticks. */
export function stackedHurt(cards: readonly CardDefinition[]): number[] {
  const out: number[] = [];
  for (const card of cards) {
    for (const e of card.effects) {
      if (!isHarm(e)) continue;
      effectTicks(e, card.compoundPattern).forEach((v, t) => {
        const rite = Math.max(0, t - 1);
        while (out.length <= rite) out.push(0);
        out[rite] += v;
      });
    }
  }
  return out;
}

/** The most HP the deck can take off one rival by stacking up to `maxCards` cards for a full purse of corruption. */
export function bestStack(deck: readonly CardDefinition[], maxCards = 4, budget = MAX_ENERGY): CardDefinition[] {
  type Pick = { total: number; cards: CardDefinition[] };
  // best[n][c] = best n cards costing at most c
  const best: Pick[][] = Array.from({ length: maxCards + 1 }, () => Array.from({ length: budget + 1 }, () => ({ total: 0, cards: [] })));
  for (const card of deck) {
    const total = stackedHurt([card]).reduce((a, b) => a + b, 0);
    if (total === 0) continue;
    for (let n = maxCards; n >= 1; n--) {
      for (let c = budget; c >= card.cost; c--) {
        const from = best[n - 1][c - card.cost];
        if (from.total + total > best[n][c].total) best[n][c] = { total: from.total + total, cards: [...from.cards, card] };
      }
    }
  }
  return best[maxCards][budget].cards;
}

/** Holes worth knowing about, in plain words. */
export function deckGaps(deck: readonly CardDefinition[]): string[] {
  if (deck.length < 10) return [];
  const gaps: string[] = [];
  if (!deck.some(hurts)) gaps.push("Nothing here hurts a rival.");
  if (deck.filter(keepsAlive).length < 2) gaps.push("Almost nothing keeps you alive: no ward, mend or siphon.");
  if (!deck.some((c) => c.effects.some((e) => isHarm(e) && e.targetMode === "aoe"))) gaps.push("No card hits every foe. That costs you with 3 or 4 players.");
  if (deck.filter((c) => c.cost <= 1).length < deck.length / 5) gaps.push("Few cheap cards: your first rites will be slow.");
  return gaps.slice(0, 2);
}
