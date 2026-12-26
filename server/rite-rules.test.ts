/**
 * The OFFERING, DEBT, VOWS and PACTS, played through the real server engine
 * against an in-memory database.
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

import { getGameState, lockInCards, startGame, swearVow } from "./gameEngine";
import { ALL_CARDS } from "../shared/cardData";
import type { CardDefinition } from "../shared/gameTypes";
import { curseRemaining, severSaves, severTarget, stokeAdds, stokeTarget, type Curse } from "../shared/offering";
import {
  GRUDGE_MULT,
  HEAL_STEPS, JOINT_MULT, vengeanceMult,
  STACK_STEPS,
  allianceStack,
  DEBT_BLEED,
  DEBT_LIMIT,
  DEBT_MARK,
  OATHBREAKER_MARK,
  PACT_MARK,
  PACT_OFFER_MARK,
  VOW_IRON_HP,
  debtBleed,
  seatExtrasFromRows,
  vowOptions,
  vowSlotsOpen,
} from "../shared/riteRules";
import { openVowChoices } from "../shared/riteEngine";

const GAME = "game-1";
const SEATS = ["a", "b", "c", "d"] as const;
type Seat = (typeof SEATS)[number];
const pid = (s: Seat) => `player-${s}`;
const row = (s: Seat) => mem.db.table("game_players").find((p) => p.player_id === pid(s))!;
const effects = () => mem.db.table("active_effects");
const marker = (cardId: string, s: Seat) => effects().find((e) => e.card_id === cardId && e.target_player_id === row(s).id);

/** A card whose only effect is plain damage on one rival. */
const strike = (cost: number): CardDefinition =>
  ALL_CARDS.find((c) => c.cost === cost && c.effects.length === 1 && c.effects[0].type === "damage" && c.effects[0].targetMode === "single" && c.effects[0].duration >= 3 && !c.skipQueue)!;
/** A card of this cost that does nothing to its own caster. */
const costing = (cost: number): CardDefinition =>
  ALL_CARDS.find((c) => c.cost === cost && !c.skipQueue && c.effects.every((e) => e.targetMode !== "self" && !/steal|transfer|burn/.test(e.type)))!;
const blast: CardDefinition = ALL_CARDS.find((c) => c.effects.length === 1 && c.effects[0].type === "damage" && c.effects[0].targetMode === "aoe")!;
const filler: CardDefinition = ALL_CARDS.find((c) => c.cost === 0)!;

async function newGame(): Promise<void> {
  mem.db = new MemorySupabase();
  mem.db.table("games").push({ id: GAME, status: "lobby", turn_timer_seconds: 15 });
  SEATS.forEach((s, i) =>
    mem.db.table("game_players").push({ id: `seat-${s}`, game_id: GAME, player_id: pid(s), seat_index: i, chosen_sin: "greed", locked_cards: [] })
  );
  await startGame(GAME);
}

/** Everyone seals; seats not named pass. Returns once the rite has resolved. */
async function rite(seals: Partial<Record<Seat, Parameters<typeof lockInCards>[2] | { cards: Parameters<typeof lockInCards>[2]; extras: Parameters<typeof lockInCards>[3] }>> = {}): Promise<void> {
  for (const s of SEATS) {
    if (!row(s).is_alive || mem.db.table("games")[0].status !== "active") continue;
    const seal = seals[s];
    if (Array.isArray(seal) || !seal) await lockInCards(GAME, pid(s), seal ?? []);
    else await lockInCards(GAME, pid(s), seal.cards, seal.extras);
  }
}

function curseOn(target: Seat, source: Seat, more: Record<string, unknown> = {}) {
  const added = { id: mem.db.newId(), game_id: GAME, target_player_id: row(target).id, source_player_id: row(source).id, effect_type: "damage", base_value: 20, applied_at_round: 1, duration_rounds: 4, card_id: strike(2).id, current_tick: 1, compound_pattern: "standard", ...more };
  effects().push(added);
  return added;
}

beforeEach(newGame);

describe("the offering", () => {
  it("fuel gives corruption that can be spent in the same rite, and the card is gone for good", async () => {
    const card = strike(3);
    Object.assign(row("a"), { hand: [card.id, filler.id], current_energy: 2 });
    await rite({ a: { cards: [{ cardId: card.id, targetPlayerId: pid("b") }], extras: { offering: { cardId: filler.id, mode: "fuel" } } } });
    expect(row("a").hand).not.toContain(filler.id);
    expect(row("a").discard_pile).not.toContain(filler.id);
    expect(row("a").discard_pile).toContain(card.id);
    expect(marker(DEBT_MARK, "a")).toBeUndefined();
  });

  it("sever halves the worst curse on you", async () => {
    const small = curseOn("a", "b", { base_value: 6 });
    const big = curseOn("a", "c", { base_value: 20 });
    Object.assign(row("a"), { hand: [filler.id], current_energy: 0 });
    await lockInCards(GAME, pid("a"), [], { offering: { cardId: filler.id, mode: "sever" } });
    expect(row("a").locked_cards[0]).toMatchObject({ offer: "sever", offerCardId: filler.id });
    for (const seat of ["b", "c", "d"] as const) await lockInCards(GAME, pid(seat), []);
    expect(effects().find((e) => e.id === big.id)?.base_value).toBe(10);
    expect(effects().find((e) => e.id === small.id)?.base_value).toBe(6);
  });

  it("stoke makes your strongest curse on a rival run one rite longer", async () => {
    const mine = curseOn("b", "a", { base_value: 12, duration_rounds: 4, current_tick: 1 });
    Object.assign(row("a"), { hand: [filler.id] });
    await rite({ a: { cards: [], extras: { offering: { cardId: filler.id, mode: "stoke" } } } });
    expect(effects().find((e) => e.id === mine.id)?.duration_rounds).toBe(5);
  });

  it("refuses a sever with nothing to cut, and a card both played and offered", async () => {
    const card = strike(1);
    Object.assign(row("a"), { hand: [card.id, filler.id], current_energy: 3 });
    await expect(lockInCards(GAME, pid("a"), [], { offering: { cardId: filler.id, mode: "sever" } })).rejects.toThrow(/no curse on you/i);
    await expect(lockInCards(GAME, pid("a"), [{ cardId: card.id }], { offering: { cardId: card.id, mode: "fuel" } })).rejects.toThrow(/play and offer/i);
  });

  it("picks the curse with the most still to come, and values the cut and the extra tick", () => {
    const c = (id: string, more: Partial<Curse>): Curse => ({ id, targetId: "me", sourceId: "foe", effectType: "damage", baseValue: 10, tick: 1, duration: 3, pattern: "standard", ...more });
    const nearlyDone = c("x", { baseValue: 30, tick: 2 }); // 60 left
    const long = c("y", { baseValue: 20, tick: 1, duration: 5 }); // 20+40+60+100 left
    expect(curseRemaining(nearlyDone)).toBe(60);
    expect(severTarget([nearlyDone, long], "me")?.id).toBe("y");
    expect(severSaves(nearlyDone)).toBe(30);
    expect(stokeAdds(c("z", { baseValue: 10, duration: 3 }))).toBe(30);
    expect(stokeTarget([c("z", { sourceId: "me", targetId: "foe" })], "me", new Set(["foe"]))?.id).toBe("z");
    expect(stokeTarget([c("z", { sourceId: "me", targetId: "foe" })], "me", new Set())).toBeNull();
  });
});

describe("debt", () => {
  it(`lets a player seal up to ${DEBT_LIMIT} over their corruption, then bleeds them at the rite's end`, async () => {
    const card = costing(4);
    Object.assign(row("a"), { hand: [card.id], current_energy: 2 });
    const hpBefore = row("a").current_hp;
    await rite({ a: [{ cardId: card.id, targetPlayerId: pid("b") }] });
    const debt = marker(DEBT_MARK, "a")!;
    expect(debt.base_value).toBe(2);
    expect(debt.current_tick).toBe(1);
    expect(hpBefore - row("a").current_hp).toBe(debtBleed(2, 0));
    expect(debtBleed(2, 0)).toBe(2 * DEBT_BLEED);
  });

  it("refuses to lend past the limit", async () => {
    const card = costing(5);
    Object.assign(row("a"), { hand: [card.id], current_energy: 2 });
    await expect(lockInCards(GAME, pid("a"), [{ cardId: card.id }])).rejects.toThrow(/borrow/i);
  });

  it("is paid first from unspent corruption, and is gone when paid in full", async () => {
    const card = costing(4);
    Object.assign(row("a"), { hand: [card.id], current_energy: 2 });
    await rite({ a: [{ cardId: card.id, targetPlayerId: pid("b") }] });
    // New rite: 0 left + 1 income. Passing pays 1 of the 2 owed.
    expect(row("a").current_energy).toBe(1);
    await rite();
    expect(marker(DEBT_MARK, "a")!.base_value).toBe(1);
    await rite();
    expect(marker(DEBT_MARK, "a")).toBeUndefined();
  });

  it("climbs the compound curve the longer it stays open", () => {
    expect([0, 1, 2, 3, 4].map((rites) => debtBleed(1, rites))).toEqual([8, 8, 16, 24, 40]);
    expect(debtBleed(2, 3, true)).toBe(24);
  });
});

describe("vows", () => {
  it("opens one slot at rites 1, 7 and 13", () => {
    expect([1, 6, 7, 12, 13, 20].map(vowSlotsOpen)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it("offers three vows, the same every time for the same seat, never one already sworn", () => {
    const first = vowOptions("g:seat", 0, []);
    expect(first).toHaveLength(3);
    expect(vowOptions("g:seat", 0, [])).toEqual(first);
    expect(vowOptions("g:seat", 1, [first[0]])).not.toContain(first[0]);
  });

  it("swears one vow per open slot and only from the three on offer", async () => {
    const choices = openVowChoices(GAME, row("a").id, 1, []);
    const notOffered = (["kindling", "clean_cut", "long_burn", "forgiven", "hoard", "iron", "malice"] as const).find((v) => !choices.includes(v))!;
    expect((await swearVow(GAME, pid("a"), notOffered)).success).toBe(false);
    expect((await swearVow(GAME, pid("a"), choices[0])).success).toBe(true);
    expect((await swearVow(GAME, pid("a"), choices[1])).success).toBe(false);
    const state = await getGameState(GAME);
    expect(state.players.find((p) => p.id === pid("a"))?.extras?.vows).toEqual([choices[0]]);
    expect(state.activeEffects).toHaveLength(0);
  });

  it("the Vow of Iron raises HP, now and to the limit", async () => {
    mem.db.table("games")[0].current_round = 13;
    const before = { hp: row("a").current_hp, max: row("a").max_hp };
    const held: any[] = [];
    for (let slot = 0; slot < 3; slot++) {
      const choices = openVowChoices(GAME, row("a").id, 13, held);
      const pick = choices.includes("iron") ? "iron" : choices[0];
      await swearVow(GAME, pid("a"), pick);
      held.push(pick);
    }
    const iron = held.includes("iron") ? VOW_IRON_HP : 0;
    expect(row("a").current_hp).toBe(before.hp + iron);
    expect(row("a").max_hp).toBe(before.max + iron);
  });
});

describe("alliance and backstab", () => {
  const ask = (from: Seat, to: Seat) => ({ cards: [], extras: { pactWith: pid(to) } });
  const stab = { cards: [], extras: { backstab: true } };
  /** a and b allied, then `rites` quiet rites together. */
  const allied = async (rites = 0) => {
    await rite({ a: ask("a", "b"), b: ask("b", "a") });
    for (let i = 0; i < rites; i++) await rite();
  };
  const quiet = () => {
    for (const s of ["a", "b", "c", "d"] as const) Object.assign(row(s), { hand: [], deck: [], current_hp: 200, max_hp: 333, chosen_sin: null });
  };

  it("compounds: 10, 20, 40, 70, 120, 200, and no further", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(allianceStack)).toEqual([0, 10, 20, 40, 70, 120, 200, 200]);
    expect(STACK_STEPS).toEqual([10, 20, 40, 70, 120, 200]);
    expect(HEAL_STEPS).toEqual([4, 7, 14, 25, 42, 70]);
  });

  it("starts when both ask in the same rite; whoever stands alone gains corruption", async () => {
    await rite({ a: ask("a", "b"), b: ask("b", "a") });
    expect(marker(PACT_MARK, "a")?.source_player_id).toBe(row("b").id);
    expect(marker(PACT_MARK, "b")?.source_player_id).toBe(row("a").id);
    // 2 to start, +1 for the rite; the two without an ally get one more.
    expect(row("a").current_energy).toBe(3);
    expect(row("b").current_energy).toBe(3);
    expect(row("c").current_energy).toBe(4);
    expect(row("d").current_energy).toBe(4);
  });

  it("can be answered a rite later", async () => {
    await rite({ a: ask("a", "b") });
    expect(marker(PACT_OFFER_MARK, "b")?.source_player_id).toBe(row("a").id);
    expect(marker(PACT_MARK, "a")).toBeUndefined();
    await rite({ b: ask("b", "a") });
    expect(marker(PACT_MARK, "a")).toBeDefined();
    expect(marker(PACT_OFFER_MARK, "b")).toBeUndefined();
  });

  it("an unanswered offer lapses", async () => {
    await rite({ a: ask("a", "b") });
    await rite();
    expect(marker(PACT_OFFER_MARK, "b")).toBeUndefined();
  });

  it("area cards pass over an ally", async () => {
    await allied();
    Object.assign(row("a"), { hand: [blast.id], current_energy: 7 });
    const hp = { b: row("b").current_hp, c: row("c").current_hp };
    await rite({ a: [{ cardId: blast.id }] });
    expect(row("b").current_hp).toBe(hp.b);
    expect(row("c").current_hp).toBeLessThan(hp.c);
  });

  it.each([[0, 10], [1, 20], [2, 40], [3, 70], [4, 120]])("a backstab after %i quiet rites takes a stack of %i", async (rites, stack) => {
    quiet();
    await allied(rites);
    const hp = { a: row("a").current_hp, b: row("b").current_hp };
    await rite({ a: stab });
    expect(row("b").current_hp).toBe(hp.b - stack);
    expect(row("a").current_hp).toBe(hp.a + stack / 2);
    expect(marker(PACT_MARK, "a")).toBeUndefined();
    expect(marker(PACT_MARK, "b")).toBeUndefined();
    expect(marker(OATHBREAKER_MARK, "a")?.source_player_id).toBe(row("b").id);
    expect(marker(OATHBREAKER_MARK, "b")).toBeUndefined();
    await expect(lockInCards(GAME, pid("a"), [], { pactWith: pid("c") })).rejects.toThrow(/cannot ally/i);
  });

  it("goes through ward and can kill", async () => {
    quiet();
    await allied(3);
    curseOn("b", "b", { effect_type: "shield_gain", base_value: 50 });
    Object.assign(row("b"), { current_hp: 60 });
    await rite({ a: stab });
    expect(row("b").is_alive).toBe(false);
    expect(row("b").current_hp).toBe(0);
  });

  it("both stabbing in the same rite hurts both and heals neither", async () => {
    quiet();
    await allied(2);
    const hp = { a: row("a").current_hp, b: row("b").current_hp };
    await rite({ a: stab, b: stab });
    expect(row("a").current_hp).toBe(hp.a - 40);
    expect(row("b").current_hp).toBe(hp.b - 40);
    expect(marker(OATHBREAKER_MARK, "a")).toBeDefined();
    expect(marker(OATHBREAKER_MARK, "b")).toBeDefined();
  });

  it("a damage card aimed at your ally is a backstab too, and the card lands at its own strength", async () => {
    await allied();
    const card = strike(2);
    Object.assign(row("a"), { hand: [card.id], current_energy: 7 });
    await rite({ a: [{ cardId: card.id, targetPlayerId: pid("b") }] });
    const stored = effects().find((e) => e.card_id === card.id && e.target_player_id === row("b").id);
    expect(stored?.base_value).toBe(card.effects[0].baseValue);
    expect(marker(OATHBREAKER_MARK, "a")).toBeDefined();
  });

  it("the one who was stabbed hits the traitor harder, and only the traitor", async () => {
    await allied();
    await rite({ a: stab });
    const card = strike(2);
    for (const target of ["a", "c"] as const) {
      Object.assign(row("b"), { hand: [card.id], current_energy: 7 });
      await rite({ b: [{ cardId: card.id, targetPlayerId: pid(target) }] });
      const stored = effects().find((e) => e.card_id === card.id && e.target_player_id === row(target).id);
      const base = card.effects[0].baseValue;
      expect(stored?.base_value).toBe(target === "a" ? Math.round(base * GRUDGE_MULT) : base);
    }
  });

  it("vengeance compounds: harder every rite, up to double", async () => {
    expect([1, 2, 3, 8, 9, 20].map(vengeanceMult).map((m) => +m.toFixed(2))).toEqual([1.25, 1.35, 1.45, 1.95, 2, 2]);
    quiet();
    await allied();
    await rite({ a: stab });
    await rite();
    await rite();
    const card = strike(2);
    Object.assign(row("b"), { hand: [card.id], current_energy: 7 });
    await rite({ b: [{ cardId: card.id, targetPlayerId: pid("a") }] });
    const stored = effects().find((e) => e.card_id === card.id && e.target_player_id === row("a").id);
    expect(stored?.base_value).toBe(Math.round(card.effects[0].baseValue * vengeanceMult(3)));
  });

  it("either ally can part in peace: both heal by how long they held, and both are free again", async () => {
    quiet();
    await allied(2);
    const hp = { a: row("a").current_hp, b: row("b").current_hp };
    await rite({ b: { cards: [], extras: { part: true } } });
    expect(row("a").current_hp).toBe(hp.a + HEAL_STEPS[2]);
    expect(row("b").current_hp).toBe(hp.b + HEAL_STEPS[2]);
    expect(marker(PACT_MARK, "a")).toBeUndefined();
    expect(marker(PACT_MARK, "b")).toBeUndefined();
    expect(marker(OATHBREAKER_MARK, "b")).toBeUndefined();
    await rite({ a: ask("a", "c"), c: ask("c", "a") });
    expect(marker(PACT_MARK, "a")).toBeDefined();
  });

  it("a knife beats a handshake", async () => {
    quiet();
    await allied(2);
    const hp = { a: row("a").current_hp, b: row("b").current_hp };
    await rite({ a: { cards: [], extras: { part: true } }, b: stab });
    expect(row("a").current_hp).toBe(hp.a - 40);
    expect(row("b").current_hp).toBe(hp.b + 20);
    expect(marker(OATHBREAKER_MARK, "b")).toBeDefined();
  });

  it("allies who aim at the same rival both hit harder; aiming apart they do not", async () => {
    quiet();
    await allied();
    const card = strike(2);
    const base = card.effects[0].baseValue;
    const aim = (to: Seat) => [{ cardId: card.id, targetPlayerId: pid(to) }];
    const arm = () => { for (const s of ["a", "b", "d"] as const) Object.assign(row(s), { hand: [card.id], current_energy: 7 }); };
    const landed = (by: Seat, on: Seat) => effects().filter((e) => e.card_id === card.id && e.source_player_id === row(by).id && e.target_player_id === row(on).id).map((e) => e.base_value);
    arm();
    await rite({ a: aim("c"), b: aim("d") });
    expect(landed("a", "c")).toEqual([base]);
    arm();
    await rite({ a: aim("d"), b: aim("c"), d: aim("c") });
    expect(landed("d", "c")).toEqual([base]);
    arm();
    await rite({ a: aim("c"), b: aim("c") });
    expect(landed("a", "c")).toContain(Math.round(base * JOINT_MULT));
    expect(landed("b", "c")).toContain(Math.round(base * JOINT_MULT));
  });

  it("kept to the end, it heals both and leaves no mark", async () => {
    quiet();
    await allied(5);
    const hp = { a: row("a").current_hp, b: row("b").current_hp, c: row("c").current_hp };
    expect(marker(PACT_MARK, "a")).toBeDefined();
    await rite();
    expect(marker(PACT_MARK, "a")).toBeUndefined();
    expect(row("a").current_hp).toBe(hp.a + HEAL_STEPS[5]);
    expect(row("b").current_hp).toBe(hp.b + HEAL_STEPS[5]);
    expect(row("c").current_hp).toBe(hp.c);
    expect(marker(OATHBREAKER_MARK, "a")).toBeUndefined();
  });

  it("cannot backstab without an ally", async () => {
    await expect(lockInCards(GAME, pid("a"), [], { backstab: true })).rejects.toThrow(/no ally/i);
    await expect(lockInCards(GAME, pid("a"), [], { part: true })).rejects.toThrow(/no ally/i);
  });
});

describe("markers are not curses", () => {
  it("a debt is never ticked as damage, and the board never lists it as an effect", async () => {
    const card = costing(4);
    Object.assign(row("a"), { hand: [card.id], current_energy: 2 });
    await rite({ a: [{ cardId: card.id, targetPlayerId: pid("b") }] });
    const state = await getGameState(GAME);
    expect(state.activeEffects.every((e) => !e.cardId.startsWith("~"))).toBe(true);
    expect(state.players.find((p) => p.id === pid("a"))?.extras?.debt).toEqual({ points: 2, rites: 1 });
    expect(seatExtrasFromRows(effects(), [row("a").id])[row("a").id].debt?.points).toBe(2);
  });
});

describe("the last sinner standing", () => {
  it("wins at once: a curse still running on them does not take the game back", async () => {
    for (const s of ["c", "d"] as const) Object.assign(row(s), { is_alive: false, current_hp: 0 });
    Object.assign(row("b"), { current_hp: 5 });
    Object.assign(row("a"), { current_hp: 5 });
    // Seat order makes b's curse tick first; a's would follow and kill a too.
    curseOn("b", "a", { base_value: 50 });
    curseOn("a", "b", { base_value: 50 });
    await rite();
    await rite();
    const game = mem.db.table("games")[0];
    expect(game.status).toBe("finished");
    expect(game.winner_id).toBe(pid("a"));
  });

  it("a card stops when Wrath's vengeance kills its caster between two hits", async () => {
    const twice = ALL_CARDS.find((c) => c.sin !== "wrath" && c.effects.filter((e) => e.type === "damage" && e.targetMode !== "self").length >= 2 && c.effects[0].type === "damage");
    const double = twice ?? ALL_CARDS.find((c) => c.sin !== "wrath" && c.effects[0].type === "damage" && c.effects.slice(1).some((e) => e.type === "heal_steal"))!;
    await newGame();
    for (const s of ["c", "d"] as const) Object.assign(row(s), { is_alive: false, current_hp: 0 });
    Object.assign(row("a"), { current_hp: 1, chosen_sin: double.sin, current_energy: 7, hand: [double.id] });
    Object.assign(row("b"), { chosen_sin: "wrath", current_hp: double.effects[0].baseValue + 1, current_shield: 0 });
    await rite({ a: { cards: [{ cardId: double.id, targetPlayerId: pid("b") }] } });
    expect(row("b")).toMatchObject({ is_alive: true, current_hp: 1 });
    expect(mem.db.table("games")[0]).toMatchObject({ status: "finished", winner_id: pid("b") });
  });

  it("leaves one standing when two alliances all draw their knives at once", async () => {
    await newGame();
    await rite({ a: { cards: [], extras: { pactWith: pid("b") } }, b: { cards: [], extras: { pactWith: pid("a") } }, c: { cards: [], extras: { pactWith: pid("d") } }, d: { cards: [], extras: { pactWith: pid("c") } } });
    for (const s of ["a", "b", "c", "d"] as const) Object.assign(row(s), { current_hp: 1 });
    const stab = { cards: [], extras: { backstab: true } };
    await rite({ a: stab, b: stab, c: stab, d: stab });
    const game = mem.db.table("games")[0];
    expect(game.status).toBe("finished");
    expect(game.winner_id).toBeTruthy();
  });

  // Wrath's costly cards used to kill the last rival and then their own caster: nobody won.
  it("wins with a card that would have cost them their life", async () => {
    const costly = ALL_CARDS.find((c) => c.effects[0].type === "damage" && c.effects.slice(1).some((e) => e.type === "self_damage"))!;
    await newGame();
    for (const s of ["c", "d"] as const) Object.assign(row(s), { is_alive: false, current_hp: 0 });
    Object.assign(row("a"), { current_hp: 1, current_energy: 7, hand: [costly.id] });
    Object.assign(row("b"), { current_hp: 1, current_shield: 0 });
    await rite({ a: { cards: [{ cardId: costly.id, targetPlayerId: pid("b") }] } });
    expect(row("a")).toMatchObject({ is_alive: true, current_hp: 1 });
    expect(mem.db.table("games")[0]).toMatchObject({ status: "finished", winner_id: pid("a") });
  });

  // Endurance strikes after the rite has closed. A death there used to be noticed a rite late.
  it("wins the moment Endurance fells the last rival", async () => {
    await newGame();
    for (const s of ["c", "d"] as const) Object.assign(row(s), { is_alive: false, current_hp: 0 });
    Object.assign(row("a"), { chosen_sin: "sloth", current_energy: 5 });
    Object.assign(row("b"), { current_hp: 1, current_shield: 0 });
    await rite();
    expect(row("b").is_alive).toBe(false);
    expect(mem.db.table("games")[0]).toMatchObject({ status: "finished", winner_id: pid("a") });
  });

  it("frees the ally of someone Endurance fells: no alliance with the dead", async () => {
    await newGame();
    await rite({ b: { cards: [], extras: { pactWith: pid("c") } }, c: { cards: [], extras: { pactWith: pid("b") } } });
    expect(marker(PACT_MARK, "b")).toBeTruthy();
    Object.assign(row("a"), { chosen_sin: "sloth", current_energy: 5 });
    Object.assign(row("c"), { current_hp: 1, current_shield: 0 });
    await rite();
    expect(row("c").is_alive).toBe(false);
    expect(marker(PACT_MARK, "b")).toBeUndefined();
    await expect(lockInCards(GAME, pid("b"), [], { pactWith: pid("d") })).resolves.not.toThrow();
  });
});
