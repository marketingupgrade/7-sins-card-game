/**
 * Runs the compiled rules (weighModule.ts): one thread that plays games at one table. Used by shared/weigh.ts,
 * in the browser through a few workers (client/src/lib/weighDecks.ts), on the server directly.
 */
import { ALL_CARDS } from "./cardData";
import type { EffectType, SinType, TargetMode } from "./gameTypes";
import {
  ENVY_JEALOUSY_PCT, GLUTTONY_DEVOURER_ENERGY, GREED_TAX_PCT, LUST_TEMPTATION_PCT, PRIDE_HUBRIS_MULT,
  SLOTH_ENDURANCE_AOE_MULT, SLOTH_ENDURANCE_CAP, SLOTH_ENDURANCE_MULT, WRATH_VENGEANCE_PCT,
} from "./gameTypes";
import { WEIGH_MODULE } from "./weighModule";
import { PLAYER_WEIGHTS } from "./weighPlayers";

export interface TableSeat { sin: SinType; deck: readonly string[] }

export const WEIGH_SINS: readonly SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];
export const WEIGH_EFFECTS: readonly EffectType[] = [
  "damage", "self_damage", "heal_gain", "heal_steal", "shield_gain", "shield_steal", "energy_regen", "energy_steal",
  "energy_block", "affliction_amplify", "draw_boost", "draw_reduction", "discard_burn", "affliction_transfer", "heal_block", "shield_block",
];
const TARGETS: readonly TargetMode[] = ["single", "duo", "aoe", "self"];
const PATTERNS = ["standard", "aggressive", "slowburn"];

/** Cards by number, one sin after the other. */
export const WEIGH_CARDS = WEIGH_SINS.flatMap((sin) => ALL_CARDS.filter((c) => c.sin === sin));
const NUMBER = new Map(WEIGH_CARDS.map((c, i) => [c.id, i] as const));

/** The most games one call can hand back. */
export const GAMES_PER_CALL = 16000;

interface Module {
  memory: { buffer: ArrayBuffer };
  io_at(): number;
  out_at(): number;
  trace_at(): number;
  setup(): number;
  play(players: number, games: number, jitter: number, seed: number, traced: number): number;
}

function rulesInNumbers(players: number): number[] {
  const out: number[] = [
    WEIGH_CARDS.length, WRATH_VENGEANCE_PCT, SLOTH_ENDURANCE_MULT, SLOTH_ENDURANCE_CAP, SLOTH_ENDURANCE_AOE_MULT,
    GREED_TAX_PCT, ENVY_JEALOUSY_PCT, PRIDE_HUBRIS_MULT, LUST_TEMPTATION_PCT, GLUTTONY_DEVOURER_ENERGY,
  ];
  for (const c of WEIGH_CARDS) {
    out.push(WEIGH_SINS.indexOf(c.sin), c.cost, PATTERNS.indexOf(c.compoundPattern), c.skipQueue ? 1 : 0, c.effects.length);
    for (const e of c.effects) out.push(WEIGH_EFFECTS.indexOf(e.type), e.baseValue, e.duration, TARGETS.indexOf(e.targetMode));
  }
  if (out.some((v) => !(v >= 0))) throw new Error("A card uses something the Scales do not know");
  for (const w of PLAYER_WEIGHTS[Math.min(Math.max(players, 2), 4) as 2 | 3 | 4]) out.push(...w);
  return out;
}

/** Can these decks be weighed? Every card has to be a card of the player's own sin (campaign bosses bring their own). */
export function canWeigh(seats: readonly TableSeat[]): boolean {
  return seats.length >= 2 && seats.length <= 4 && seats.every((s) => {
    const row = WEIGH_SINS.indexOf(s.sin);
    return row >= 0 && s.deck.length >= 5 && s.deck.length <= 60 && s.deck.every((id) => WEIGH_CARDS[NUMBER.get(id) ?? -1]?.sin === s.sin);
  });
}

function bytes(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export class WeighTable {
  private constructor(private readonly module: Module, private readonly seats: readonly TableSeat[]) {}

  static async open(seats: readonly TableSeat[]): Promise<WeighTable> {
    const { instance } = await WebAssembly.instantiate(bytes(WEIGH_MODULE), {});
    const module = instance.exports as unknown as Module;
    new Float64Array(module.memory.buffer, module.io_at(), 8192).set(rulesInNumbers(seats.length));
    module.setup();
    return new WeighTable(module, seats);
  }

  /** Per game: the seat that won, then the HP every seat began with. */
  play(hp: readonly number[], games: number, jitter: number, seed: number): Int16Array {
    this.seat(hp);
    const n = this.seats.length;
    const done = this.module.play(n, Math.min(games, GAMES_PER_CALL), jitter, seed, 0);
    return new Int16Array(this.module.memory.buffer, this.module.out_at(), done * (n + 1)).slice();
  }

  /** The same, with every move written down (server/weigh.test.ts replays it). */
  trace(hp: readonly number[], games: number, jitter: number, seed: number): Int32Array {
    this.seat(hp);
    this.module.play(this.seats.length, games, jitter, seed, 1);
    const all = new Int32Array(this.module.memory.buffer, this.module.trace_at(), 1 << 18);
    return all.slice(0, all.indexOf(-7));
  }

  private seat(hp: readonly number[]): void {
    const io = new Float64Array(this.module.memory.buffer, this.module.io_at(), 8192);
    let at = 0;
    this.seats.forEach((s, k) => {
      io[at++] = WEIGH_SINS.indexOf(s.sin);
      io[at++] = hp[k];
      io[at++] = s.deck.length;
      for (const id of s.deck) io[at++] = NUMBER.get(id) as number;
    });
  }
}
