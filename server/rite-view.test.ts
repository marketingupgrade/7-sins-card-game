/**
 * What the board says about offerings, debt, vows and pacts, and what a
 * phantom decides to do with them. Pure functions: no database, no browser.
 */
import { describe, it, expect } from "vitest";
import type { ActiveEffect, PlayerState } from "../shared/gameTypes";
import { ALL_CARDS } from "../shared/cardData";
import { DEBT_LIMIT, emptySeatExtras, selectionSeconds, VOW_RITE_EXTRA_SECONDS, type SeatExtras } from "../shared/riteRules";
import { planBotRite } from "../shared/botRites";
import { debtLine, notesForRite, offeringOptions, allyAim, pactStanding, pendingRules, riteNotes, spendView } from "../client/src/lib/riteView";

const extras = (over: Partial<SeatExtras> = {}): SeatExtras => ({ ...emptySeatExtras(), ...over });

const player = (id: string, over: Partial<PlayerState> = {}): PlayerState =>
  ({
    id,
    gamePlayerId: `gp-${id}`,
    username: id.toUpperCase(),
    seatIndex: 0,
    chosenSin: "wrath",
    currentHp: 333,
    maxHp: 333,
    isAlive: true,
    hand: [],
    deckCount: 20,
    currentEnergy: 3,
    maxEnergy: 7,
    bonusEnergy: 0,
    hasLockedIn: false,
    extras: extras(),
    ...over,
  }) as PlayerState;

const damageCard = ALL_CARDS.find((c) => c.effects.length === 1 && c.effects[0].type === "damage" && c.effects[0].targetMode === "single")!;

const curse = (id: string, on: string, by: string, over: Partial<ActiveEffect> = {}): ActiveEffect =>
  ({
    id,
    targetPlayerId: `gp-${on}`,
    sourcePlayerId: `gp-${by}`,
    effectType: "damage",
    baseValue: 10,
    durationRounds: 4,
    currentTick: 1,
    compoundPattern: "standard",
    cardId: damageCard.id,
    isCompounding: true,
    appliedAtRound: 1,
    ...over,
  }) as ActiveEffect;

describe("the offering sheet", () => {
  const me = player("me");
  const rival = player("rival");

  it("offers only fuel when nothing is running", () => {
    const options = offeringOptions(me, [me, rival], []);
    expect(options.map((o) => [o.mode, o.available])).toEqual([["fuel", true], ["sever", false], ["stoke", false]]);
    expect(options[0].detail).toBe("You can spend 4 this rite instead of 3.");
  });

  it("puts the number on a sever and a stoke", () => {
    const fx = [curse("c1", "me", "rival"), curse("c2", "rival", "me")];
    const [, sever, stoke] = offeringOptions(me, [me, rival], fx);
    // Ticks left of a 10-base standard curse after its first: 10, 20, 30 = 60; halved saves 30.
    expect(sever).toMatchObject({ available: true, detail: `${damageCard.name} still has 60 damage to deal you. That drops to 30.` });
    // One more rite adds the fifth tick: 10 × 5.
    expect(stoke).toMatchObject({ available: true, detail: `${damageCard.name} hits RIVAL one more time, for 50 extra damage.` });
  });

  it("reflects the vows that change an offering", () => {
    const sworn = player("me", { extras: extras({ vows: ["kindling", "clean_cut", "long_burn"] }) });
    const fx = [curse("c1", "me", "rival"), curse("c2", "rival", "me")];
    const [fuel, sever, stoke] = offeringOptions(sworn, [sworn, rival], fx);
    expect(fuel.detail).toBe("You can spend 5 this rite instead of 3.");
    expect(sever.detail).toBe(`${damageCard.name} still has 60 damage to deal you. It stops now.`);
    // Two more rites: the fifth and sixth ticks, 50 + 80.
    expect(stoke.detail).toBe(`${damageCard.name} hits RIVAL 2 more times, for 130 extra damage.`);
  });

  it("never stokes a curse on someone who has fallen", () => {
    const dead = player("rival", { isAlive: false });
    const [, , stoke] = offeringOptions(me, [me, dead], [curse("c2", "rival", "me")]);
    expect(stoke.available).toBe(false);
  });
});

describe("what a seal costs", () => {
  it("spends corruption first, then credit", () => {
    const me = player("me", { currentEnergy: 3 });
    expect(spendView(me, null, 2)).toMatchObject({ own: 3, credit: DEBT_LIMIT, limit: 5, left: 1, borrowing: 0, owedAfter: 0, bleed: 0 });
    expect(spendView(me, null, 5)).toMatchObject({ left: 0, borrowing: 2, owedAfter: 2, bleed: 16 });
  });

  it("counts fuel from the offering, never past the cap", () => {
    const me = player("me", { currentEnergy: 3 });
    expect(spendView(me, { cardId: "x", mode: "fuel" }, 0).own).toBe(4);
    expect(spendView(me, { cardId: "x", mode: "sever" }, 0).own).toBe(3);
    expect(spendView(player("me", { currentEnergy: 7 }), { cardId: "x", mode: "fuel" }, 0).own).toBe(7);
  });

  it("shrinks credit by what is owed, and lets unspent corruption pay it", () => {
    const me = player("me", { currentEnergy: 4, extras: extras({ debt: { points: 2, rites: 1 } }) });
    const idle = spendView(me, null, 0);
    expect(idle).toMatchObject({ credit: 0, limit: 4, owedAfter: 0, bleed: 0 });
    expect(debtLine(idle, 2)).toBe("You owe 2 corruption. What you leave unspent this rite pays it off.");
    const spent = spendView(me, null, 3);
    // 1 left pays 1 of 2; the point left bleeds at the second rite's rate (8).
    expect(spent).toMatchObject({ owedAfter: 1, bleed: 8 });
    expect(debtLine(spent, 2)).toBe("You owe 2 corruption. Leave some unspent to pay it, or lose 8 HP this rite.");
  });

  it("says nothing when there is no debt and none is taken", () => {
    expect(debtLine(spendView(player("me"), null, 1), 0)).toBeNull();
    expect(debtLine(spendView(player("me"), null, 4), 0)).toMatch(/^1 more than you have\. The debt costs 8 HP/);
  });

  it("halves the bleed for the Vow of Absolution", () => {
    const me = player("me", { currentEnergy: 0, extras: extras({ vows: ["forgiven"] }) });
    expect(spendView(me, null, 2).bleed).toBe(8);
  });
});

describe("where an alliance stands", () => {
  const three = (mine: Partial<SeatExtras> = {}, theirs: Partial<SeatExtras> = {}) => {
    const me = player("me", { extras: extras(mine) });
    const rival = player("rival", { extras: extras(theirs) });
    return { me, rival, all: [me, rival, player("third")] };
  };

  it("is open between two free players with a third alive", () => {
    const { me, rival, all } = three();
    expect(pactStanding(me, rival, all, 3)).toEqual({ kind: "open" });
  });

  it("is closed with only two alive", () => {
    const { me, rival } = three();
    expect(pactStanding(me, rival, [me, rival], 3).kind).toBe("closed");
  });

  it("shows an offer from either side", () => {
    const a = three({ pactOffersFrom: ["gp-rival"] });
    expect(pactStanding(a.me, a.rival, a.all, 3)).toEqual({ kind: "theyAsk" });
    const b = three({ pactOfferTo: "gp-rival" });
    expect(pactStanding(b.me, b.rival, b.all, 3)).toEqual({ kind: "youAsked" });
  });

  it("counts the rites an alliance has left and the stack it holds", () => {
    const { me, rival, all } = three({ pact: { partnerId: "gp-rival", sinceRound: 2, untilRound: 6 } }, { pact: { partnerId: "gp-me", sinceRound: 2, untilRound: 6 } });
    expect(pactStanding(me, rival, all, 4)).toEqual({ kind: "partner", ritesLeft: 3, held: 2, stack: 20, heal: 7 });
    expect(pactStanding(me, all[2], all, 4).kind).toBe("closed");
  });

  it("shuts out a traitor", () => {
    const { me, rival, all } = three({}, { oathbreaker: true });
    expect(pactStanding(me, rival, all, 3)).toMatchObject({ kind: "closed", why: "A Traitor. No alliance." });
  });
});

describe("what your ally aims at", () => {
  const pact = { sinceRound: 2, untilRound: 8 };
  const me = player("me", { extras: extras({ pact: { partnerId: "gp-ally", ...pact } }) });
  const ally = (targetPlayerId: string, hasLockedIn = true) =>
    player("ally", { hasLockedIn, extras: extras({ pact: { partnerId: "gp-me", ...pact } }), lockedCards: [{ playerId: "ally", gamePlayerId: "gp-ally", cardId: damageCard.id, targetPlayerId, skipQueue: false }] });
  const rest = [player("x"), player("y")];

  it("is shown once they have sealed, but never when it is you", () => {
    expect(allyAim(me, [me, ally("x"), ...rest], 4)?.id).toBe("x");
    expect(allyAim(me, [me, ally("x", false), ...rest], 4)).toBeNull();
    expect(allyAim(me, [me, ally("me"), ...rest], 4)).toBeNull();
    expect(allyAim(rest[0], [me, ally("y"), ...rest], 4)).toBeNull();
  });
});

describe("the forecast under an alliance", () => {
  const pact = { sinceRound: 2, untilRound: 8 };
  const base = { pact: { partnerId: "gp-ally", ...pact } };
  const ally = player("ally", { hasLockedIn: true, lockedCards: [{ playerId: "ally", gamePlayerId: "gp-ally", cardId: damageCard.id, targetPlayerId: "x", skipQueue: false }] });
  const table = (me: ReturnType<typeof player>) => [me, ally, player("x"), player("y")];

  it("boosts the rival you both aim at, and only that one", () => {
    const me = player("me", { extras: extras(base) });
    const rules = pendingRules(me, table(me), 5, ["x", "y"], null);
    expect(rules.boost!("x")).toBe(1.25);
    expect(rules.boost!("y")).toBe(1);
    expect(rules.spareId).toBe("ally");
    expect(pendingRules(me, table(me), 5, ["y"], null).boost!("x")).toBe(1);
  });

  it("shows the knife and the parting before they are sealed", () => {
    const me = player("me", { extras: extras(base) });
    expect(pendingRules(me, table(me), 5, [], "backstab").extra).toEqual([
      { playerId: "ally", type: "damage", value: 40 },
      { playerId: "me", type: "heal_gain", value: 20 },
    ]);
    expect(pendingRules(me, table(me), 5, ["ally"], null).extra![0]).toMatchObject({ playerId: "ally", value: 40 });
    expect(pendingRules(me, table(me), 5, [], "part").extra!.map((e) => e.value)).toEqual([14, 14]);
  });

  it("counts vengeance and Malice", () => {
    const me = player("me", { extras: extras({ vows: ["malice"], betrayedBy: ["gp-x"], betrayedAt: { "gp-x": 3 } }) });
    expect(pendingRules(me, table(me), 5, ["x"], null).boost!("x")).toBeCloseTo(1.25 * 1.35);
    expect(pendingRules(me, table(me), 5, ["y"], null).boost!("y")).toBe(1.25);
  });
});

describe("the rite's notes", () => {
  const me = player("me");
  const rival = player("rival");
  const third = player("third");
  const all = [me, rival, third];
  const entry = (who: string, type: string, data: Record<string, unknown>, round = 2) => ({ player_id: `gp-${who}`, action_type: type, action_data: data, round_number: round });

  it("puts offerings, debt and vows in words, from the viewer's seat", () => {
    const notes = riteNotes(
      [
        entry("me", "offering", { mode: "fuel", asked: "fuel", cardName: "Kindle", value: 1 }),
        entry("rival", "offering", { mode: "stoke", asked: "stoke", cardName: "Smolder", value: 40, curseCardId: damageCard.id, curseOn: "gp-me" }),
        entry("me", "debt", { kind: "borrowed", borrowed: 2, owed: 2 }),
        entry("me", "debt", { kind: "bled", bleed: 16, owed: 2 }),
        entry("rival", "debt", { kind: "cleared", paid: 1 }),
        entry("third", "vow", { vow: "iron", name: "Vow of Iron" }),
        entry("me", "play_card", { cardId: "x" }),
      ],
      all,
      "me"
    );
    expect(notes.map((n) => n.text)).toEqual([
      "You sacrificed Kindle: +1 corruption.",
      `RIVAL sacrificed Smolder and extended ${damageCard.name} on you: +40 damage.`,
      "You borrowed 2 corruption.",
      "Your debt bled 16 HP. 2 still owed.",
      "RIVAL paid off their debt.",
      "THIRD swore the Vow of Iron.",
    ]);
    expect(notes.map((n) => n.mine)).toEqual([true, true, true, true, false, false]);
  });

  it("says when an offering had nothing to act on", () => {
    const [note] = riteNotes([entry("rival", "offering", { mode: "fuel", asked: "sever", cardName: "Kindle", value: 1 })], all, "me");
    expect(note.text).toBe("RIVAL sacrificed Kindle: +1 corruption. No curse was left to halve, so it gave corruption instead.");
  });

  it("names an alliance once, keeps an offer between its two players, and tells everyone of a backstab", () => {
    const log = [
      entry("me", "pact", { kind: "struck", partner: "gp-rival", rites: 4 }),
      entry("rival", "pact", { kind: "struck", partner: "gp-me", rites: 4 }),
      entry("rival", "pact", { kind: "offered", partner: "gp-third" }, 3),
      entry("third", "betrayal", { partner: "gp-rival", stack: 40, drained: 20 }, 4),
      entry("me", "pact", { kind: "honoured", partner: "gp-rival", heal: 25 }, 5),
      entry("rival", "pact", { kind: "honoured", partner: "gp-me", heal: 25 }, 5),
      entry("me", "betrayal", { partner: "gp-third", stack: 20, drained: 0, mutual: true }, 6),
      entry("third", "betrayal", { partner: "gp-me", stack: 20, drained: 0, mutual: true }, 6),
    ];
    const seen = riteNotes(log, all, "me");
    expect(seen.map((n) => n.text)).toEqual([
      "You and RIVAL are allies. Your trust compounds for up to 4 rites.",
      "THIRD backstabbed RIVAL for the whole stack: 40 damage. THIRD drained 20 HP. They are a Traitor now.",
      "You and RIVAL kept faith to the end: +25 HP each.",
      "You and THIRD backstabbed each other in the same rite: 20 damage each.",
    ]);
    expect(seen.map((n) => n.moment?.kind)).toEqual(["allied", "backstab", "honoured", "backstab"]);
    expect(riteNotes(log, all, "third").map((n) => n.text)).toContain("RIVAL asks you to ally. Accept this rite and it starts.");
  });

  it("lists a rite's notes with the viewer's own first", () => {
    const notes = riteNotes([entry("rival", "vow", { name: "Vow of Iron" }), entry("me", "vow", { name: "Vow of Malice" }), entry("me", "vow", { name: "Vow of Iron" }, 7)], all, "me");
    expect(notesForRite(notes, 2).map((n) => n.text)).toEqual(["You swore the Vow of Malice.", "RIVAL swore the Vow of Iron."]);
  });
});

describe("time to seal", () => {
  it("is longer on the rites where a vow is sworn", () => {
    expect(selectionSeconds(15, 1)).toBe(15 + VOW_RITE_EXTRA_SECONDS);
    expect(selectionSeconds(15, 7)).toBe(15 + VOW_RITE_EXTRA_SECONDS);
    expect(selectionSeconds(15, 2)).toBe(15);
  });
});

describe("what a phantom does with the new rules", () => {
  const seat = (id: string, over: Record<string, unknown> = {}) => ({
    id: `gp-${id}`,
    player_id: id,
    chosen_sin: "wrath",
    current_hp: 333,
    max_hp: 333,
    is_alive: true,
    current_energy: 3,
    hand: ALL_CARDS.filter((c) => c.sin === "wrath").slice(0, 5).map((c) => c.id),
    consumed_this_round: false,
    ...over,
  });
  const marker = (cardId: string, on: string, by: string, over: Record<string, unknown> = {}) => ({
    id: `${cardId}-${on}`, card_id: cardId, effect_type: "damage", target_player_id: `gp-${on}`, source_player_id: `gp-${by}`, base_value: 0, current_tick: 0, duration_rounds: 99, applied_at_round: 1, ...over,
  });
  const plan = (over: Partial<Parameters<typeof planBotRite>[0]> = {}) =>
    planBotRite({
      gameId: "g",
      round: 1,
      bot: seat("bot"),
      players: [seat("bot"), seat("human"), seat("bot2")],
      rows: [],
      temper: "balanced",
      isBot: (id: string) => id.startsWith("bot"),
      random: () => 0,
      ...over,
    });

  it("swears a vow when one is open and none once it is held", () => {
    expect(plan().vow).not.toBeNull();
    const held = plan({ rows: [marker(`~vow:${plan().vow}`, "bot", "bot")] });
    expect(held.vow).toBeNull();
  });

  it("never asks another phantom to ally", () => {
    for (let round = 2; round <= 12; round++) {
      const p = plan({ round, players: [seat("bot"), seat("bot2"), seat("bot3")] });
      expect(p.pactWith).toBeNull();
    }
  });

  it("accepts a human's offer", () => {
    const p = plan({ round: 3, rows: [marker("~pactoffer", "bot", "human", { duration_rounds: 1, applied_at_round: 2 })] });
    expect(p.pactWith).toBe("human");
  });

  it("spares its ally while the alliance holds", () => {
    const rows = [marker("~pact", "bot", "human", { duration_rounds: 4, applied_at_round: 2 }), marker("~pact", "human", "bot", { duration_rounds: 4, applied_at_round: 2 })];
    const p = plan({ round: 3, rows, random: () => 0.99 });
    expect(p.spare).toBe("human");
    expect(p.betray).toBeNull();
    expect(p.pactWith).toBeNull();
  });

  it("stabs for certain gain: never in the first rites, unless the stack kills", () => {
    const rows = [marker("~pact", "bot", "human", { duration_rounds: 4, applied_at_round: 2 }), marker("~pact", "human", "bot", { duration_rounds: 4, applied_at_round: 2 })];
    expect(plan({ round: 3, rows }).betray).toBeNull();
    const weak = [seat("bot"), seat("human", { current_hp: 10 }), seat("bot2")];
    expect(plan({ round: 3, rows, players: weak }).betray).toBe("human");
  });

  it("finds a bigger stack harder to resist, and sometimes parts in peace", () => {
    const at = (round: number, roll: number) => {
      const rows = [marker("~pact", "bot", "human", { duration_rounds: 6, applied_at_round: 2 }), marker("~pact", "human", "bot", { duration_rounds: 6, applied_at_round: 2 })];
      return plan({ round, rows, temper: "aggressive", bot: seat("bot", { hand: [] }), random: () => roll });
    };
    expect([3, 4, 5, 6, 7, 8].map((round) => at(round, 0.25).betray)).toEqual([null, null, null, null, "human", "human"]);
    expect(at(6, 0.22).betray).toBeNull();
    expect(at(6, 0.2).betray).toBe("human");
    const calm = [marker("~pact", "bot", "human", { duration_rounds: 6, applied_at_round: 2 }), marker("~pact", "human", "bot", { duration_rounds: 6, applied_at_round: 2 })];
    expect(plan({ round: 5, rows: calm, temper: "defensive", bot: seat("bot", { hand: [] }), random: () => 0.1 })).toMatchObject({ betray: null, part: true });
    expect(plan({ round: 4, rows: calm, temper: "defensive", bot: seat("bot", { hand: [] }), random: () => 0.1 }).part).toBe(false);
  });

  it("aims where its ally already aims", () => {
    const rows = [marker("~pact", "bot", "human", { duration_rounds: 6, applied_at_round: 2 }), marker("~pact", "human", "bot", { duration_rounds: 6, applied_at_round: 2 })];
    const human = seat("human", { locked_cards: [{ playerId: "human", cardId: damageCard.id, targetPlayerId: "bot2" }] });
    expect(plan({ round: 3, rows, players: [seat("bot"), human, seat("bot2")], random: () => 0.5 }).follow).toBe("bot2");
    const onMe = seat("human", { locked_cards: [{ playerId: "human", cardId: damageCard.id, targetPlayerId: "bot" }] });
    expect(plan({ round: 3, rows, players: [seat("bot"), onMe, seat("bot2")], random: () => 0.5 }).follow).toBeNull();
  });

  it("borrows for a strong card it cannot pay for, but never while it already owes", () => {
    // A hand of one dear card, one corruption short of it.
    const dear = ALL_CARDS.filter((c) => c.sin === "wrath" && c.cost >= 4).find((c) => {
      const bot = seat("bot", { hand: [c.id], current_energy: c.cost - 1, consumed_this_round: true });
      return plan({ round: 4, bot }).borrowFor === c.id;
    });
    expect(dear, "some wrath card is worth borrowing for").toBeDefined();
    const bot = seat("bot", { hand: [dear!.id], current_energy: dear!.cost - 1, consumed_this_round: true });
    const owing = plan({ round: 4, bot, rows: [marker("~debt", "bot", "bot", { base_value: 1, current_tick: 1 })] });
    expect(owing.borrowFor).toBeNull();
    // Nor when it would rather not: the dice decide, and a high roll says no.
    expect(plan({ round: 4, bot, random: () => 0.99 }).borrowFor).toBeNull();
  });

  it("offers its weakest card when free to, and nothing once it has given one this rite", () => {
    expect(plan({ round: 4 }).offering).not.toBeNull();
    const p = plan({ round: 4, bot: seat("bot", { consumed_this_round: true }) });
    expect(p.offering).toBeNull();
  });
});
