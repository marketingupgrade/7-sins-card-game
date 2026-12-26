/**
 * What a played card costs its owner: the card leaves the hand and its corruption is spent,
 * whatever else the card does.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemorySupabase } from "./testing/memorySupabase";

const mem = vi.hoisted(() => ({ db: null as unknown as MemorySupabase }));
// The decks are weighed in weigh.test.ts; here everyone starts at 333.
vi.mock("../shared/weighDecks", () => ({ weighDecks: async (seats: readonly unknown[]) => seats.map(() => 333) }));
vi.mock("./supabaseServer", () => ({ getServerSupabase: () => mem.db }));
vi.mock("./chronicleEngine", () => ({
  generateAndSaveRoundNarrative: async () => undefined,
  assembleAndSaveChronicle: async () => undefined,
}));

import { lockInCards, startGame } from "./gameEngine";
import { ALL_CARDS } from "../shared/cardData";
import type { CardDefinition } from "../shared/gameTypes";

const GAME = "game-1";
const row = (i: number) => mem.db.table("game_players")[i];

async function newGame(sins: string[]) {
  mem.db = new MemorySupabase();
  mem.db.table("games").push({ id: GAME, status: "lobby", turn_timer_seconds: 15 });
  sins.forEach((sin, i) => mem.db.table("game_players").push({ id: `seat-${i}`, game_id: GAME, player_id: `player-${i}`, seat_index: i, chosen_sin: sin, locked_cards: [] }));
  await startGame(GAME);
}
/** Seat 0 plays one card with this much corruption; the other seat passes. */
async function play(card: CardDefinition, energy: number) {
  row(0).hand = [card.id];
  row(0).current_energy = energy;
  await lockInCards(GAME, "player-0", [{ cardId: card.id, targetPlayerId: "player-1" }]);
  await lockInCards(GAME, "player-1", []);
}
const only = (type: string) => (c: CardDefinition) => !c.skipQueue && c.effects.some((e) => e.type === type && e.targetMode === "self") && !c.effects.some((e) => /self_damage|burn/.test(e.type));

describe("a played card is paid for", () => {
  beforeEach(() => newGame(["pride", "greed"]));

  it("a card that draws leaves the hand", async () => {
    const card = ALL_CARDS.find((c) => only("draw_boost")(c) && c.cost <= 3)!;
    await play(card, 5);
    expect(row(0).hand).not.toContain(card.id);
    expect(row(0).discard_pile.filter((id: string) => id === card.id)).toHaveLength(1);
  });

  it("a card that gives corruption still costs its corruption", async () => {
    const card = ALL_CARDS.find((c) => only("energy_regen")(c) && !only("draw_boost")(c) && c.compoundPattern === "standard" && c.cost >= 2 && c.cost <= 4 && c.effects.every((e) => e.type !== "energy_steal"))!;
    const regen = card.effects.find((e) => e.type === "energy_regen")!;
    await play(card, 5);
    // paid, plus the first tick, plus the second tick when the rite ends if it runs on, plus one for the new rite
    expect(row(0).current_energy).toBe(Math.min(7, 5 - card.cost + regen.baseValue * (regen.duration > 1 ? 2 : 1) + 1));
  });

  it("life stolen is not lost when the same card also heals", async () => {
    await newGame(["greed", "greed"]); // no passive that changes these numbers
    const card = ALL_CARDS.find(only("draw_boost"))!; // borrowed for the test, put back below
    const before = card.effects;
    card.effects = [
      { type: "heal_steal", baseValue: 10, duration: 1, targetMode: "single" },
      { type: "heal_gain", baseValue: 5, duration: 1, targetMode: "self" },
    ];
    row(0).current_hp = 100;
    await play(card, 7);
    card.effects = before;
    expect(row(0).current_hp).toBe(115);
  });

  it("two draws in a row from a reshuffled pile give two different cards", async () => {
    const card = ALL_CARDS.find(only("draw_boost"))!; // borrowed for the test, put back below
    const before = card.effects;
    card.effects = [{ type: "draw_boost", baseValue: 2, duration: 1, targetMode: "self" }];
    row(0).deck = [];
    row(0).discard_pile = ["lust_01", "lust_02", "lust_03"];
    await play(card, 7);
    card.effects = before;
    const all = [...row(0).hand, ...row(0).deck, ...row(0).discard_pile].sort();
    expect(all).toEqual([card.id, "lust_01", "lust_02", "lust_03"].sort());
  });

  it("a sealed card a rival knocked out of the hand is not copied", async () => {
    await newGame(["greed", "greed"]);
    const [a, b] = ALL_CARDS.filter((c) => c.sin === "greed" && !c.skipQueue && c.cost === 1); // borrowed, put back below
    const keep = [a.effects, b.effects] as const;
    a.effects = [{ type: "draw_reduction", baseValue: 1, duration: 1, targetMode: "single" }];
    b.effects = [{ type: "heal_gain", baseValue: 1, duration: 1, targetMode: "self" }];
    row(0).current_hp = 100; // fewer HP, so seat 0's card lands first
    row(0).hand = [a.id]; row(1).hand = [b.id]; row(1).discard_pile = []; row(1).deck = ["lust_01", "lust_02"];
    row(0).current_energy = row(1).current_energy = 5;
    await lockInCards(GAME, "player-0", [{ cardId: a.id, targetPlayerId: "player-1" }]);
    await lockInCards(GAME, "player-1", [{ cardId: b.id }]);
    [a.effects, b.effects] = keep;
    expect([...row(1).hand, ...row(1).deck, ...row(1).discard_pile].filter((id: string) => id === b.id)).toHaveLength(1);
  });

  describe("blocks do what the card says", () => {
    /** Seat 0 puts this on seat 1 for two rites, seat 1 plays `mine`; then a rite each in which only seat 1 plays. */
    async function blocked(type: "heal_block" | "energy_block", mine: CardDefinition["effects"][number]) {
      await newGame(["greed", "greed"]);
      const [a, b] = ALL_CARDS.filter((c) => c.sin === "greed" && !c.skipQueue && c.cost === 1);
      const keep = [a.effects, b.effects] as const;
      a.effects = [{ type, baseValue: 1, duration: 2, targetMode: "single" }];
      b.effects = [mine];
      const seen: number[][] = [];
      row(1).current_hp = 200; // more HP than seat 0, so seat 0's card lands first
      row(0).current_hp = 100;
      for (let i = 0; i < 3; i++) {
        row(0).hand = [a.id]; row(1).hand = [b.id]; row(1).current_energy = 1; row(0).current_energy = 7;
        await lockInCards(GAME, "player-0", i === 0 ? [{ cardId: a.id, targetPlayerId: "player-1" }] : []);
        await lockInCards(GAME, "player-1", [{ cardId: b.id }]);
        seen.push([row(1).current_hp, row(1).current_energy]);
      }
      [a.effects, b.effects] = keep;
      return seen;
    }
    it("no healing for two rites, then healing again", async () => {
      const seen = await blocked("heal_block", { type: "heal_gain", baseValue: 10, duration: 1, targetMode: "self" });
      expect(seen.map((x) => x[0])).toEqual([200, 200, 210]);
    });
    it("no corruption for two rites, not even the rite's own", async () => {
      const seen = await blocked("energy_block", { type: "energy_regen", baseValue: 1, duration: 1, targetMode: "self" });
      expect(seen.map((x) => x[1])).toEqual([0, 0, 2]);
      expect(mem.db.table("active_effects").filter((e) => /_block$/.test(e.effect_type))).toHaveLength(0);
    });
  });
});
