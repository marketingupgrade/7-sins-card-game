/**
 * Where you sit must not matter. Seats used to break ties, and whoever created
 * the room won 21% at a table of four skilled players while the last seat won 29%.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemorySupabase } from "./testing/memorySupabase";

const mem = vi.hoisted(() => ({ db: null as unknown as MemorySupabase }));
vi.mock("./supabaseServer", () => ({ getServerSupabase: () => mem.db }));
vi.mock("./chronicleEngine", () => ({
  generateAndSaveRoundNarrative: async () => undefined,
  assembleAndSaveChronicle: async () => undefined,
}));

import { lockInCards } from "./gameEngine";
import { orderPlays } from "../client/src/lib/riteFlow";
import { ALL_CARDS } from "../shared/cardData";
import type { LockedPlay, PlayerState } from "../shared/gameTypes";
import { inTickOrder, inTurnOrder, tieRank } from "../shared/turnOrder";

const NAMES = ["ann", "bob", "cat", "dan"];
const SINS = ["sloth", "lust", "greed", "wrath"];
const only = (sin: string, mode: string) =>
  ALL_CARDS.find((c) => c.sin === sin && c.effects.length === 1 && c.effects[0].type === "damage" && c.effects[0].targetMode === mode && c.effects[0].duration > 1 && !c.skipQueue)!;
const BLAST = only("wrath", "aoe");
const STRIKE = only("greed", "single");

/** The same four people with the same cards, sitting in the given order. */
async function play(seating: string[], hp: Record<string, number>, rites: number) {
  mem.db = new MemorySupabase();
  mem.db.table("games").push({ id: "g", status: "active", current_round: 3, turn_phase: "selection", locked_plays: [], turn_timer_seconds: 15 });
  seating.forEach((n, seat) =>
    mem.db.table("game_players").push({
      id: `row-of-${n}`, game_id: "g", player_id: n, seat_index: seat, chosen_sin: SINS[NAMES.indexOf(n)], is_alive: true, current_hp: hp[n], max_hp: 333, current_shield: 0,
      current_energy: 7, max_energy: 7, hand: [BLAST.id, STRIKE.id, BLAST.id, STRIKE.id], deck: [], discard_pile: [], locked_cards: [],
    })
  );
  for (let r = 0; r < rites; r++)
    for (const n of NAMES) {
      const me = mem.db.table("game_players").find((p) => p.player_id === n)!;
      if (!me.is_alive || mem.db.table("games")[0].status !== "active") continue;
      const foe = NAMES.filter((x) => x !== n && mem.db.table("game_players").find((p) => p.player_id === x)!.is_alive)[0];
      const cards = [...new Set(me.hand as string[])].slice(0, 1).map((cardId) => ({ cardId, targetPlayerId: foe }));
      await lockInCards("g", n, cards);
    }
  const game = mem.db.table("games")[0];
  return { winner: game.winner_id ?? null, status: game.status, hp: Object.fromEntries(NAMES.map((n) => [n, mem.db.table("game_players").find((p) => p.player_id === n)!.current_hp])) };
}

const SEATINGS = [NAMES, [...NAMES].reverse(), ["cat", "ann", "dan", "bob"], ["bob", "dan", "ann", "cat"]];

describe("where you sit does not matter", () => {
  it.each([
    ["everyone on equal HP", { ann: 333, bob: 333, cat: 333, dan: 333 }, 3],
    ["everyone about to fall at once", { ann: 3, bob: 3, cat: 3, dan: 3 }, 2],
    ["close to the end, all different", { ann: 41, bob: 38, cat: 44, dan: 40 }, 3],
  ])("the same game ends the same in every seating: %s", async (_name, hp, rites) => {
    const first = await play(SEATINGS[0], hp, rites);
    for (const seating of SEATINGS.slice(1)) expect(await play(seating, hp, rites)).toEqual(first);
  });

  it("the draw is even: each of four players comes first about a quarter of the time", () => {
    const wins: Record<string, number> = { ann: 0, bob: 0, cat: 0, dan: 0 };
    const n = 8000;
    for (let i = 0; i < n; i++) wins[inTurnOrder(NAMES.map((player_id) => ({ player_id, current_hp: 333 })), `game-${i >> 3}`, (i & 7) + 1)[0].player_id]++;
    // chi-square with 3 degrees of freedom: 16.3 is the 0.1% limit. The draw is fixed, so this never flickers.
    expect(NAMES.reduce((s, k) => s + (wins[k] - n / 4) ** 2 / (n / 4), 0)).toBeLessThan(16.3);
  });

  it("the draw changes from rite to rite, and is the same on every device", () => {
    const firsts = new Set(Array.from({ length: 20 }, (_, r) => inTurnOrder(NAMES.map((player_id) => ({ player_id, current_hp: 1 })), "g", r)[0].player_id));
    expect(firsts.size).toBe(4);
    expect(tieRank("g", 2, "ann")).toBe(tieRank("g", 2, "ann"));
  });

  it("fewest HP goes first, so the one with the most is dealt with last", () => {
    const rows = [{ id: "1", player_id: "ann", current_hp: 9 }, { id: "2", player_id: "bob", current_hp: 4 }];
    const order = inTurnOrder(rows, "g", 1);
    expect(order.map((p) => p.player_id)).toEqual(["bob", "ann"]);
    const fx = [{ id: "x", target_player_id: "1", applied_at_round: 1 }, { id: "z", target_player_id: "2", applied_at_round: 2 }, { id: "y", target_player_id: "2", applied_at_round: 1 }];
    expect(inTickOrder(fx, order).map((e) => e.id)).toEqual(["y", "z", "x"]);
  });

  it("the board reveals tied cards in the engine's order", () => {
    const players = NAMES.map((id, seatIndex) => ({ id, seatIndex, currentHp: 333, tieRank: tieRank("g", 5, id) }) as PlayerState);
    const plays = NAMES.map((playerId) => ({ playerId, gamePlayerId: playerId, cardId: STRIKE.id }) as LockedPlay);
    expect(orderPlays(plays, players).map((p) => p.playerId)).toEqual(inTurnOrder(NAMES.map((player_id) => ({ player_id, current_hp: 333 })), "g", 5).map((p) => p.player_id));
  });
});
