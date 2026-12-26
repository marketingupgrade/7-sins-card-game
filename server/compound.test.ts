/**
 * Compound forecast — the numbers behind the board's bars.
 * Timing must match the engine: a sealed card lands ticks 0 and 1 in the
 * rite it is played; a stored effect at current_tick t lands tick t next.
 */
import { describe, it, expect } from "vitest";
import type { ActiveEffect, CardDefinition, PlayerState } from "../shared/gameTypes";
import { LUST_TEMPTATION_PCT } from "../shared/gameTypes";
import {
  effectTicks,
  forecastActive,
  forecastPending,
  leadEffect,
  mergeForecast,
} from "../client/src/lib/compound";

const player = (id: string, hp = 333, alive = true): PlayerState =>
  ({
    id,
    gamePlayerId: `gp-${id}`,
    username: id,
    seatIndex: 0,
    chosenSin: "wrath",
    currentHp: hp,
    maxHp: 333,
    isAlive: alive,
    hand: [],
    deckSize: 20,
    discardSize: 0,
    currentEnergy: 3,
    maxEnergy: 7,
    bonusEnergy: 0,
    lockedCards: [],
    hasLockedIn: false,
    consumedThisRound: false,
  }) as PlayerState;

const effect = (over: Partial<ActiveEffect>): ActiveEffect => ({
  id: "e",
  targetPlayerId: "gp-b",
  sourcePlayerId: "gp-a",
  effectType: "damage",
  baseValue: 5,
  appliedAtRound: 1,
  durationRounds: 4,
  cardId: "c",
  currentTick: 1,
  compoundPattern: "aggressive",
  ...over,
});

const card = (over: Partial<CardDefinition>): CardDefinition =>
  ({
    id: "c",
    name: "Card",
    sin: "wrath",
    cost: 1,
    tier: "common",
    compoundPattern: "aggressive",
    description: "",
    effects: [{ type: "damage", baseValue: 5, duration: 4, targetMode: "single" }],
    ...over,
  }) as CardDefinition;

describe("effectTicks", () => {
  it("lists every tick of a pattern", () => {
    expect(effectTicks({ type: "damage", baseValue: 5, duration: 4, targetMode: "single" }, "aggressive")).toEqual([5, 10, 20, 40]);
    expect(effectTicks({ type: "damage", baseValue: 3, duration: 5, targetMode: "single" }, "standard")).toEqual([3, 3, 6, 9, 15]);
  });
});

describe("forecastActive", () => {
  it("starts at the stored tick and stops at the duration", () => {
    // aggressive ×5, stored at tick 1 of 4 → 10, 20, 40, then nothing
    const f = forecastActive([effect({})], "gp-b", 4);
    expect(f.map((s) => s.net)).toEqual([-10, -20, -40, 0]);
  });

  it("nets heals against damage", () => {
    const f = forecastActive(
      [effect({}), effect({ id: "h", effectType: "heal_gain", baseValue: 4, compoundPattern: "slowburn", currentTick: 0, durationRounds: 2 })],
      "gp-b",
      3
    );
    expect(f[0]).toEqual({ harm: 10, help: 4, net: -6 });
    expect(f[1]).toEqual({ harm: 20, help: 4, net: -16 });
    expect(f[2]).toEqual({ harm: 40, help: 0, net: -40 });
  });

  it("ignores effects that do not move HP and other players' effects", () => {
    const f = forecastActive(
      [effect({ effectType: "energy_steal" }), effect({ effectType: "shield_gain" }), effect({ targetPlayerId: "gp-c" })],
      "gp-b"
    );
    expect(f.every((s) => s.net === 0)).toBe(true);
  });

  it("shows Lust what its damage over time gives back, and nobody else", () => {
    expect(forecastActive([effect({})], "gp-a", 2, "lust").map((s) => s.net)).toEqual([10, 20].map((dmg) => Math.round(dmg * LUST_TEMPTATION_PCT)));
    expect(forecastActive([effect({})], "gp-a", 2, "wrath").map((s) => s.net)).toEqual([0, 0]);
  });

  it("counts Temptation for a card you are about to seal: not on the first hit, on every tick after", () => {
    const lust = { ...player("a"), chosenSin: "lust" as const };
    const hit = card({ effects: [{ type: "damage", baseValue: 10, duration: 3, targetMode: "single" }] });
    const f = forecastPending([{ card: hit, targetPlayerId: "b" }], lust, [lust, player("b")], 2);
    expect(f.b.map((s) => s.net)).toEqual([-30, -40]);
    expect(f.a.map((s) => s.net)).toEqual([20, 40].map((dmg) => Math.round(dmg * LUST_TEMPTATION_PCT)));
  });

  it("credits heal_steal to its caster", () => {
    const f = forecastActive([effect({ effectType: "heal_steal" })], "gp-a", 2);
    expect(f.map((s) => s.net)).toEqual([10, 20]);
  });
});

describe("forecastPending", () => {
  const a = player("a");
  const b = player("b");
  const c = player("c", 100);

  it("counts what an alliance does: harder on a shared victim, past the ally, and the knife itself", () => {
    const [a, b, c, d] = ["a", "b", "c", "d"].map((id) => player(id));
    const hit = card({ effects: [{ type: "damage", baseValue: 8, duration: 1, targetMode: "single" }] });
    const f = forecastPending([{ card: hit, targetPlayerId: "c" }], a, [a, b, c, d], 1, { boost: (id) => (id === "c" ? 1.25 : 1) });
    expect(f.c[0].net).toBe(-10);
    const wide = card({ effects: [{ type: "damage", baseValue: 5, duration: 1, targetMode: "aoe" }] });
    const spared = forecastPending([{ card: wide }], a, [a, b, c, d], 1, { spareId: "b", extra: [{ playerId: "a", type: "heal_gain", value: 20 }] });
    expect(Object.keys(spared).sort()).toEqual(["a", "c", "d"]);
    expect(spared.a[0].net).toBe(20);
  });

  it("lands ticks 0 and 1 in the rite the card is played", () => {
    const f = forecastPending([{ card: card({}), targetPlayerId: "b" }], a, [a, b], 4);
    // 5 + 10 now, then 20, then 40
    expect(f.b.map((s) => s.harm)).toEqual([15, 20, 40, 0]);
    expect(f.a).toBeUndefined();
  });

  it("aims at the only opponent in a duel without an explicit target", () => {
    const f = forecastPending([{ card: card({}) }], a, [a, b], 2);
    expect(f.b[0].harm).toBe(15);
  });

  it("shows nothing for an untargeted single-target card at a full table", () => {
    const f = forecastPending([{ card: card({}) }], a, [a, b, c], 2);
    expect(f).toEqual({});
  });

  it("hits everyone with aoe, the two lowest with duo, and the caster with self effects", () => {
    const d = player("d", 50);
    const aoe = forecastPending([{ card: card({ effects: [{ type: "damage", baseValue: 5, duration: 1, targetMode: "aoe" }] }) }], a, [a, b, c, d], 1);
    expect(Object.keys(aoe).sort()).toEqual(["b", "c", "d"]);
    const duo = forecastPending([{ card: card({ effects: [{ type: "damage", baseValue: 5, duration: 1, targetMode: "duo" }] }) }], a, [a, b, c, d], 1);
    expect(Object.keys(duo).sort()).toEqual(["c", "d"]);
    const self = forecastPending(
      [{ card: card({ effects: [{ type: "self_damage", baseValue: 5, duration: 1, targetMode: "self" }, { type: "heal_gain", baseValue: 9, duration: 1, targetMode: "self" }] }) }],
      a,
      [a, b],
      1
    );
    expect(self.a[0]).toEqual({ harm: 5, help: 9, net: 4 });
  });

  it("skips dead players", () => {
    const dead = player("x", 0, false);
    const f = forecastPending([{ card: card({ effects: [{ type: "damage", baseValue: 5, duration: 1, targetMode: "aoe" }] }) }], a, [a, b, dead], 1);
    expect(Object.keys(f)).toEqual(["b"]);
  });
});

describe("mergeForecast / leadEffect", () => {
  it("adds pending on top of active", () => {
    const active = forecastActive([effect({})], "gp-b", 2);
    const pending = forecastPending([{ card: card({}), targetPlayerId: "b" }], player("a"), [player("a"), player("b")], 2).b;
    expect(mergeForecast(active, pending).map((s) => s.net)).toEqual([-25, -40]);
    expect(mergeForecast(active, undefined)).toBe(active);
  });

  it("picks the effect aimed at someone else over the card's own cost", () => {
    const immolation = card({
      effects: [
        { type: "self_damage", baseValue: 11, duration: 2, targetMode: "self" },
        { type: "damage", baseValue: 13, duration: 2, targetMode: "aoe" },
      ],
    });
    expect(leadEffect(immolation)?.type).toBe("damage");
    const mend = card({ effects: [{ type: "heal_gain", baseValue: 5, duration: 2, targetMode: "self" }] });
    expect(leadEffect(mend)?.type).toBe("heal_gain");
  });
});
