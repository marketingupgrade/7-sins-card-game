/**
 * The Scales play games by the rules in tools/scales/core.h, a second copy of the engine made for speed.
 * Here that copy is held to the real engine: every game it plays is played again here, move for move, and everything
 * on the table has to be the same after every rite. If this fails after a rule change, change core.h and run build.sh.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemorySupabase } from "./testing/memorySupabase";

const mem = vi.hoisted(() => ({ db: null as unknown as MemorySupabase }));
vi.mock("./supabaseServer", () => ({ getServerSupabase: () => mem.db }));
vi.mock("./chronicleEngine", () => ({
  generateAndSaveRoundNarrative: async () => undefined,
  assembleAndSaveChronicle: async () => undefined,
}));

import { lockInCards, swearVow } from "./gameEngine";
import { DEBT_MARK, OATHBREAKER_MARK, PACT_MARK, PACT_OFFER_MARK, VOW_MARK, isMarkerRow, type VowId } from "../shared/riteRules";
import { evenHp, fairHp, fitOdds, weigh, wholeHp } from "../shared/weigh";
import { handHere, weighDecks } from "../shared/weighDecks";
import { startingHp } from "../shared/scales";
import { WEIGH_CARDS, WEIGH_EFFECTS, WEIGH_SINS, WeighTable, canWeigh, type TableSeat } from "../shared/weighTable";

const VOWS: VowId[] = ["kindling", "clean_cut", "long_burn", "forgiven", "hoard", "iron", "malice"];
const OFFERINGS = ["sever", "stoke", "fuel"] as const;
const NUMBER = new Map(WEIGH_CARDS.map((c, i) => [c.id, i]));
const id = (n: number) => WEIGH_CARDS[n].id;

/** A small repeatable random number, so a failure can be looked at again. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}
function randomSeats(players: number, random: () => number): TableSeat[] {
  return Array.from({ length: players }, () => {
    const sin = WEIGH_SINS[Math.floor(random() * 7)];
    const cards = WEIGH_CARDS.filter((c) => c.sin === sin).map((c) => [random(), c.id] as const).sort((a, b) => a[0] - b[0]);
    return { sin, deck: cards.slice(0, 30).map((c) => c[1]) };
  });
}

const mark = (r: any) =>
  !isMarkerRow(r) ? 0 : r.card_id === DEBT_MARK ? 1 : r.card_id === PACT_MARK ? 2 : r.card_id === PACT_OFFER_MARK ? 3
    : r.card_id === OATHBREAKER_MARK ? 4 : 5 + VOWS.indexOf(r.card_id.slice(VOW_MARK.length));

/** Play one recorded game again; gives back the number of rites, or throws at the first difference. */
async function replay(t: Int32Array, at: number): Promise<{ next: number; rites: number }> {
  let p = at;
  const take = () => t[p++];
  const word = (letter: string) => letter + String.fromCharCode(...Array.from({ length: 8 }, take));
  expect(take()).toBe(0);
  const n = take();
  const game = word("g");
  mem.db = new MemorySupabase();
  mem.db.table("games").push({ id: game, status: "active", current_round: 1, turn_phase: "selection", turn_timer_seconds: 15, locked_plays: [] });
  for (let i = 0; i < n; i++) {
    const sin = WEIGH_SINS[take()];
    const player_id = word("p");
    const hp = take();
    const cards = () => Array.from({ length: take() }, () => id(take()));
    const hand = cards();
    mem.db.table("game_players").push({
      id: `gp${i}`, game_id: game, player_id, seat_index: i, chosen_sin: sin, max_hp: hp, current_hp: hp, current_energy: 2, is_alive: true,
      hand, deck: cards(), discard_pile: [], locked_cards: [], consumed_this_round: false,
    });
  }
  const seat = (i: number) => mem.db.table("game_players")[i];
  let rites = 0;
  while (p < t.length && t[p] !== 0) {
    const moves: Array<() => Promise<unknown>> = [];
    while (t[p] === 1) {
      take();
      const [who, vow, card, how, ally, stab, count] = Array.from({ length: 7 }, take);
      const plays = Array.from({ length: count }, () => ({ cardId: id(take()), targetPlayerId: seat(take()).player_id as string }));
      moves.push(async () => {
        if (vow >= 0) expect((await swearVow(game, seat(who).player_id, VOWS[vow])).success).toBe(true);
        await lockInCards(game, seat(who).player_id, plays, {
          offering: card >= 0 ? { cardId: id(card), mode: OFFERINGS[how] } : null,
          pactWith: ally >= 0 ? seat(ally).player_id : null,
          backstab: !!stab,
        });
      });
    }
    expect(take()).toBe(2);
    const [round, over, winner] = [take(), take(), take()];
    const players = Array.from({ length: n }, () => {
      const [hp, max, energy, alive] = [take(), take(), take(), take()];
      return { hp, max, energy, alive, hand: Array.from({ length: take() }, take), deck: take(), discard: take() };
    });
    const effects = Array.from({ length: take() }, () => Array.from({ length: 6 }, take));
    const draws = Array.from({ length: take() / 2 }, () => (take() + 0.5) / take());
    const random = vi.spyOn(Math, "random").mockImplementation(() => draws.shift() ?? 0.5);
    for (const move of moves) await move();
    random.mockRestore();
    rites++;

    const row = mem.db.table("games")[0];
    expect(row.status === "finished").toBe(!!over);
    expect(draws).toHaveLength(0);
    if (over) {
      expect(row.winner_id).toBe(seat(winner).player_id);
      expect(Array.from({ length: n }, (_, i) => seat(i).current_hp)).toEqual(players.map((x) => x.hp));
      continue;
    }
    expect(row.current_round).toBe(round);
    expect(Array.from({ length: n }, (_, i) => {
      const s = seat(i);
      return { hp: s.current_hp, max: s.max_hp, energy: s.current_energy, alive: +s.is_alive, hand: s.hand.map((c: string) => NUMBER.get(c)), deck: s.deck.length, discard: s.discard_pile.length };
    })).toEqual(players);
    expect(mem.db.table("active_effects").map((e) => [
      Array.from({ length: n }, (_, i) => seat(i).id).indexOf(e.target_player_id), WEIGH_EFFECTS.indexOf(e.effect_type), e.base_value, e.duration_rounds, e.current_tick ?? 0, mark(e),
    ])).toEqual(effects);
  }
  return { next: p, rites };
}

describe("the Scales play by the real rules", () => {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  afterEach(() => quiet.mockClear());
  const TABLES = Number(process.env.WEIGH_TABLES ?? 12);
  for (const players of [2, 3, 4]) {
    it(`${players} players: ${TABLES * 4} games, the same after every rite`, async () => {
      const random = dice(players * 7919);
      let games = 0;
      let rites = 0;
      for (let i = 0; i < TABLES; i++) {
        const table = await WeighTable.open(randomSeats(players, random));
        const t = table.trace(Array.from({ length: players }, () => 240 + Math.floor(random() * 180)), 4, 30, i + 1);
        for (let at = 0; at < t.length; games++) {
          const r = await replay(t, at);
          at = r.next;
          rites += r.rites;
        }
      }
      expect(games).toBe(TABLES * 4);
      expect(rites).toBeGreaterThan(games * 3);
    }, 120_000);
  }
});

describe("the weighing", () => {
  /** Play at one table in this thread. */
  const at = async (seats: TableSeat[]) => {
    const table = await WeighTable.open(seats);
    let seed = 1;
    return async (hp: readonly number[], games: number, jitter: number) => {
      const out: Int16Array[] = [];
      for (let left = games; left > 0; ) {
        const s = table.play(hp, left, jitter, seed++);
        out.push(s);
        left -= s.length / (seats.length + 1);
      }
      return out;
    };
  };

  it("finds the HP that evens out known odds", () => {
    // Seat 0 is stronger by 0.9 in odds, 1 HP is worth 0.01: 45 HP down and 45 up make it even.
    const random = dice(5);
    const s = new Int16Array(3 * 40000);
    for (let g = 0; g < 40000; g++) {
      const hp = [333 + Math.round((random() - 0.5) * 60), 333 + Math.round((random() - 0.5) * 60)];
      const chance = 1 / (1 + Math.exp(-(0.9 + 0.01 * (hp[0] - hp[1]))));
      s.set([random() < chance ? 0 : 1, ...hp], g * 3);
    }
    const [a, b] = evenHp([333, 333], fitOdds([s], [333, 333], [0.009, 0.009]));
    expect(a + b).toBeCloseTo(666, 5);
    expect(Math.abs(a - 288)).toBeLessThan(4);
  });

  it("hands out whole HP that add up", () => {
    expect(wholeHp([300.4, 340.4, 358.2])).toEqual([301, 340, 358]);
  });

  it("rounds by what a hit point is worth", () => {
    // One HP counts three times as much for the first: rounding them down by 0.4 is made up by 1.2 less for the other.
    expect(fairHp([97.4, 568.6], [0.03, 0.01])).toEqual([97, 567]);
  });

  it("knows which decks it can weigh", () => {
    const seats = randomSeats(3, dice(3));
    expect(canWeigh(seats)).toBe(true);
    expect(canWeigh([seats[0], { sin: seats[1].sin, deck: ["boss_card", ...seats[1].deck.slice(1)] }])).toBe(false);
  });

  it("shares the games out over several hands, and gives the estimate when that fails", async () => {
    const seats = randomSeats(2, dice(11));
    const hp = await weighDecks(seats, async () => [await handHere(seats), await handHere(seats)]);
    expect(Math.abs(hp[0] + hp[1] - 666)).toBeLessThan(8);
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const guess = startingHp(seats.map((s) => s.sin), seats.map((s) => s.deck));
    expect(await weighDecks(seats, async () => { throw new Error("no workers"); })).toEqual(guess);
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
    // A campaign boss brings cards of its own: not weighed.
    const boss = [seats[0], { sin: seats[1].sin, deck: ["boss_card", ...seats[1].deck.slice(1)] }];
    expect(await weighDecks(boss)).toEqual(startingHp(boss.map((s) => s.sin), boss.map((s) => s.deck)));
  }, 60_000);

  it("makes a lopsided table even", async () => {
    // Every cheap card of one sin against every dear card of another.
    const pick = (sin: string, way: number) => WEIGH_CARDS.filter((c) => c.sin === sin).sort((a, b) => way * (a.cost - b.cost)).slice(0, 30).map((c) => c.id);
    const seats: TableSeat[] = [{ sin: "wrath", deck: pick("wrath", 1) }, { sin: "sloth", deck: pick("sloth", -1) }];
    const hp = await weigh(2, await at(seats));
    const fresh = await at(seats.map((s) => ({ ...s })));
    const wins = [0, 0];
    for (const s of await fresh(hp, 100000, 0)) for (let o = 0; o < s.length; o += 3) wins[s[o]]++;
    // 50.99% at most, and the check itself is off by up to half a point.
    expect(Math.max(...wins) / (wins[0] + wins[1])).toBeLessThan(0.5149);
    expect(Math.abs(hp[0] + hp[1] - 666)).toBeLessThan(8);
  }, 60_000);
});
