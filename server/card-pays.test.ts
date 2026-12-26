/**
 * What a played card costs its owner: the card leaves the hand and its corruption is spent,
 * whatever else the card does.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemorySupabase } from "./testing/memorySupabase";

const mem = vi.hoisted(() => ({ db: null as unknown as MemorySupabase }));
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
    const card = ALL_CARDS.find((c) => only("energy_regen")(c) && !only("draw_boost")(c) && c.cost >= 2 && c.cost <= 4 && c.effects.every((e) => e.type !== "energy_steal"))!;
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
});
