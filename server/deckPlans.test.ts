import { describe, expect, it } from "vitest";
import { ALL_CARDS } from "../shared/cardData";
import { MAX_ENERGY, type CardDefinition, type SinType } from "../shared/gameTypes";
import { effectSentence } from "../client/src/lib/cardText";
import { effectTicks } from "../client/src/lib/compound";
import { bestStack, DECK_SIZE, deckStack, plansForPool, roleProgress, stackedHurt, suggestCards } from "../client/src/lib/deckPlans";

const SINS: SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];
const pool = (sin: SinType) => ALL_CARDS.filter((c) => c.sin === sin);

describe("cards in plain words", () => {
  it("says something finished about every effect of every card", () => {
    for (const card of ALL_CARDS) for (const e of card.effects) {
      expect(effectSentence(e, card.compoundPattern), card.id).toMatch(/^[A-Z].*\d?.*\.$/);
      expect(effectSentence(e, card.compoundPattern)).not.toMatch(/undefined|NaN/);
    }
  });

  it("adds the ticks up", () => {
    expect(effectSentence({ type: "damage", baseValue: 8, duration: 3, targetMode: "aoe" }, "standard")).toBe("Hits every foe 3 times: 32 damage each.");
    expect(effectSentence({ type: "damage", baseValue: 8, duration: 1, targetMode: "single" }, "standard")).toBe("Hits one foe for 8.");
  });

  it("never lets ward grow: the engine puts it up at most twice", () => {
    expect(effectTicks({ type: "shield_gain", baseValue: 19, duration: 3, targetMode: "self" }, "standard")).toEqual([19, 19]);
    expect(effectTicks({ type: "shield_gain", baseValue: 19, duration: 1, targetMode: "self" }, "standard")).toEqual([19]);
  });
});

describe("deck plans", () => {
  it.each(SINS)("%s has at least three plans, and each fills to a legal deck that does its job", (sin) => {
    const cards = pool(sin);
    const plans = plansForPool(cards);
    expect(plans.length).toBeGreaterThanOrEqual(3);
    for (const plan of plans) {
      const deck = suggestCards(plan, cards, [], DECK_SIZE);
      expect(new Set(deck.map((c) => c.id)).size).toBe(DECK_SIZE);
      expect(deck.every((c) => c.sin === sin)).toBe(true);
      for (const { role, have } of roleProgress(plan, deck)) expect(have, `${sin} ${plan.name}: ${role.name}`).toBeGreaterThanOrEqual(role.want);
      expect(deck.filter((c) => c.cost <= 2).length, `${sin} ${plan.name} is playable early`).toBeGreaterThanOrEqual(12);
    }
  });

  it("keeps the cards you already chose", () => {
    const cards = pool("envy");
    const mine = cards.slice(10, 20);
    const rest = suggestCards(plansForPool(cards)[0], cards, mine, DECK_SIZE - mine.length);
    expect(rest).toHaveLength(20);
    expect(rest.some((c) => mine.includes(c))).toBe(false);
  });
});

describe("what the deck stacks", () => {
  const card = (id: string, cost: number, baseValue: number, duration: number): CardDefinition => ({
    id, name: id, sin: "envy", cost, tier: "common", compoundPattern: "standard", description: "",
    effects: [{ type: "damage", baseValue, duration, targetMode: "single" }],
  });

  it("lands two ticks in the rite a card is played, then one a rite", () => {
    expect(stackedHurt([card("a", 1, 10, 3), card("b", 1, 5, 2)])).toEqual([30, 20]);
  });

  it("finds the best cards a full purse can buy", () => {
    const best = bestStack([card("dear", 7, 20, 1), card("a", 3, 15, 1), card("b", 4, 15, 1), card("c", 5, 1, 1)]);
    expect(best.map((c) => c.id).sort()).toEqual(["a", "b"]);
    for (const sin of SINS) {
      const picks = bestStack(pool(sin));
      expect(picks.length).toBeLessThanOrEqual(4);
      expect(picks.reduce((n, c) => n + c.cost, 0)).toBeLessThanOrEqual(MAX_ENERGY);
    }
  });

  it("counts cards per effect", () => {
    expect(deckStack([card("a", 1, 10, 3), card("b", 1, 5, 2)])).toEqual([{ type: "damage", cards: 2, total: 50 }]);
  });
});
