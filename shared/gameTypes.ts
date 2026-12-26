/**
 * 7 Deadly Sins Card Game — Shared Type Definitions (v4)
 *
 * v4 Balance Overhaul (updated v5.10 — The Reckoning):
 * - ALL cards are compound-only (no flat cards)
 * - 333 HP, 20 rounds, start 2 energy +1/round (max 7), carry-over
 * - Final Reckoning at round 20: all cards in hand played, highest HP wins
 * - Defensive values scaled ×1.75 for longer, more strategic games
 * - 3 compound patterns: standard (Fibonacci), aggressive (powers of 2), slowburn
 * - 13 effect types with 4 target modes
 * - 7 faction passives tuned via Monte Carlo (15k games, max 2.9% deviation)
 * - HP increased to 333 for longer, more strategic games (v5.10)
 * - Round 16 affliction doubling mechanic
 * - Round 20 Final Reckoning mechanic (v5.10)
 *
 * These types are shared between client and server to ensure
 * type safety across the entire game stack.
 */

// ─── Sin Types ───────────────────────────────────────────────
export type SinType = "wrath" | "sloth" | "greed" | "envy" | "pride" | "lust" | "gluttony";

// ─── Effect Types (v4) ──────────────────────────────────────
/**
 * 13 effect types covering damage, healing, shielding, energy, and control:
 *
 * OFFENSIVE:
 *   damage           — Deal compound damage to target(s)
 *   self_damage       — Deal compound damage to self (Wrath specialty)
 *   affliction_amplify — Increase base value of target's worst affliction
 *   affliction_transfer — Move your worst affliction to a target
 *
 * DEFENSIVE:
 *   heal_gain         — Heal self over time (compound)
 *   shield_gain       — Gain shield over time (compound)
 *
 * STEAL (offensive + defensive):
 *   heal_steal        — Steal HP from target (instant, damage + heal)
 *   shield_steal      — Steal shield from target (instant)
 *   energy_steal      — Steal energy from target (instant)
 *
 * CONTROL (debuffs):
 *   heal_block        — Prevent target from healing for N rounds
 *   shield_block      — Prevent target from gaining shield for N rounds
 *   energy_block      — Prevent target from gaining energy for N rounds
 *
 * UTILITY:
 *   energy_gain       — Gain energy instantly (self)
 *   energy_regen      — Gain energy over multiple rounds (self)
 *   discard_burn      — Destroy cards from target's discard pile
 *   draw_boost        — Draw extra cards per turn
 *   draw_reduction    — Draw fewer cards per turn
 */
export type EffectType =
  | "damage"
  | "self_damage"
  | "heal_gain"
  | "heal_steal"
  | "heal_block"
  | "shield_gain"
  | "shield_steal"
  | "shield_block"
  | "energy_gain"
  | "energy_steal"
  | "energy_block"
  | "affliction_amplify"
  | "affliction_transfer"
  | "discard_burn"
  | "energy_regen"
  | "draw_boost"
  | "draw_reduction";

// ─── Target Modes (v4) ──────────────────────────────────────
/**
 * 4 target modes:
 *   single — Targets the enemy with the smallest share of HP left (default)
 *   duo    — Targets the 2 enemies with the smallest share of HP left
 *   aoe    — Targets all enemies
 *   self   — Targets the caster
 */
export type TargetMode = "single" | "duo" | "aoe" | "self";

// ─── Compound Patterns (v4) ─────────────────────────────────
/**
 * 3 compound tick patterns that determine how effects scale over their duration:
 *
 *   standard:   Fibonacci [1,1,2,3,5,8,13,21,34,55] — balanced scaling
 *   aggressive: Powers of 2 [1,2,4,8,16,32,...] — explosive growth
 *   slowburn:   Flat-ish [1,1,1,1,2,2,3,3,4,5] — consistent pressure
 *
 * Each tick, the effect value = baseValue * pattern[tickIndex].
 * Duration determines how many ticks occur.
 */
export type CompoundPattern = "standard" | "aggressive" | "slowburn";

export const COMPOUND_TICKS: Record<CompoundPattern, readonly number[]> = {
  standard: [1, 1, 2, 3, 5, 8, 13, 21, 34, 55],
  aggressive: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512],
  slowburn: [1, 1, 1, 1, 2, 2, 3, 3, 4, 5],
};

/**
 * Get the tick multiplier for a compound pattern at a given round index.
 * @param pattern The compound pattern type
 * @param tickIndex 0-based tick index
 */
export function getCompoundTick(pattern: CompoundPattern, tickIndex: number): number {
  const ticks = COMPOUND_TICKS[pattern];
  if (tickIndex < 0) return 0;
  return ticks[Math.min(tickIndex, ticks.length - 1)];
}

/**
 * Calculate the value of a compound effect at a specific tick.
 * @param baseValue The card's base value
 * @param pattern The compound pattern
 * @param tickIndex 0-based tick index
 */
export function getCompoundTickValue(baseValue: number, pattern: CompoundPattern, tickIndex: number): number {
  return Math.round(baseValue * getCompoundTick(pattern, tickIndex));
}

// Legacy compat: old 3-tick Fibonacci [1,1,2] — used by some UI components
export const COMPOUND_MULTIPLIERS = [1, 1, 2] as const;
export const COMPOUND_DURATION = 3;
export const COMPOUND_TOTAL_MULT = 4;

// ─── Card Effect (v4) ───────────────────────────────────────
export interface CardEffect {
  type: EffectType;
  baseValue: number;
  /** How many rounds this effect ticks. Minimum 1. */
  duration: number;
  /** Who this effect targets */
  targetMode: TargetMode;
  /** Optional description override for narrator */
  narratorText?: string;
}

// ─── Card Tier ──────────────────────────────────────────────
export type CardTier = "common" | "rare" | "epic";

// ─── Card Definition (v4) ───────────────────────────────────
/**
 * ALL cards are compound. No flat cards exist in v4.
 *
 * Each card has:
 * - A compound pattern (standard/aggressive/slowburn) that determines tick scaling
 * - One or more effects, each with its own duration and target mode
 * - A corruption (energy) cost
 * - A tier for visual styling
 */
export interface CardDefinition {
  id: string;
  name: string;
  sin: SinType;
  /** Corruption (energy) cost to play */
  cost: number;
  /** Compound tick pattern */
  compoundPattern: CompoundPattern;
  /** Card effects — all compound, tick according to compoundPattern */
  effects: CardEffect[];
  /** Short description shown on card */
  description: string;
  /** Visual tier for card border styling */
  tier: CardTier;
  /** If true, this card resolves before normal cards in the resolution queue */
  skipQueue?: boolean;
}

// ─── Energy / Corruption System (v4) ────────────────────────
/**
 * CORRUPTION SYSTEM (v4)
 *
 * Energy is themed as "Corruption" — the fuel of sin.
 *
 * Core rules:
 * - Start with 2 energy, +1 per round (cap 7)
 * - Unspent energy carries over to next round
 * - Every card has a Corruption cost (0-6 range)
 * - Can't play a card if you don't have enough Corruption
 *
 * Sin-specific passives. The numbers are the constants below, tuned in December
 * 2026 on this engine at six kinds of table (see /balance):
 * - Wrath:    VENGEANCE — reflect part of the damage that gets past your ward
 * - Sloth:    ENDURANCE — each rite: ward from corruption × hand, and corruption × AOE_MULT damage to every rival
 * - Greed:    TAX — part of a damage effect's third tick becomes ward
 * - Envy:     JEALOUSY — a hit makes the target's worst curse stronger
 * - Pride:    HUBRIS — seal the costliest card (ties count): damage, healing and ward × PRIDE_HUBRIS_MULT
 * - Lust:     TEMPTATION — damage over time heals you for most of what it deals
 * - Gluttony: DEVOURER — corruption for burned cards, about 2 for every 5
 *
 * v5.10 — The Reckoning:
 * - HP increased from 200 to 333
 * - All defensive card base values scaled ×1.75
 * - Sloth ENDURANCE cap raised from 25 to 44 (proportional to HP increase)
 * - Final Reckoning at round 20: both players play all cards in hand, highest HP wins
 */
export const MAX_ENERGY = 7;
export const ENERGY_PER_TURN = 1; // +1 energy gained per round
export const CONSUME_ENERGY_REFUND = 1; // +1 energy when banishing a card (max 1 consume per turn)

// Passive constants. Change one and the simulated win rates on /balance no longer hold.
export const WRATH_VENGEANCE_PCT = 0.3;
export const SLOTH_ENDURANCE_MULT = 0.2;
export const SLOTH_ENDURANCE_CAP = 23;
export const SLOTH_ENDURANCE_AOE_MULT = 1.5; // damage to every rival per corruption held, each rite
export const GREED_TAX_PCT = 0.3;
export const GREED_TAX_TICK = 2; // triggers on tick index 2
export const ENVY_JEALOUSY_PCT = 0.6; // the worst curse on the target grows by this much
export const PRIDE_HUBRIS_MULT = 1.15; // damage, healing and ward only, see withHubris
export const LUST_TEMPTATION_PCT = 0.75;
export const GLUTTONY_DEVOURER_ENERGY = 0.4; // rounded: 1 card burned gives 0, 2 or 3 give 1, 4 to 6 give 2

/**
 * PRIDE — HUBRIS. Whose effects are amplified this rite: every Pride player
 * who sealed a card at the highest cost any card was sealed at (ties count).
 * Decided from the sealed cards alone, before any of them lands.
 */
export function hubrisPlayerIds(
  plays: readonly { playerId: string; cardId: string }[],
  costOf: (cardId: string) => number | undefined,
  sinOf: (playerId: string) => SinType | null | undefined
): Set<string> {
  let top = -1;
  for (const play of plays) {
    const cost = costOf(play.cardId);
    if (cost !== undefined && cost > top) top = cost;
  }
  const out = new Set<string>();
  if (top < 0) return out;
  for (const play of plays) {
    if (costOf(play.cardId) === top && sinOf(play.playerId) === "pride") out.add(play.playerId);
  }
  return out;
}

/**
 * A base value under HUBRIS. Every later tick compounds from the amplified value.
 * Corruption and card draw are left alone: they come in ones and twos, so a
 * percentage rounds them up to double.
 */
export function withHubris(baseValue: number, type?: EffectType): number {
  if (type && HUBRIS_SPARES.includes(type)) return baseValue;
  return Math.round(baseValue * PRIDE_HUBRIS_MULT);
}

const HUBRIS_SPARES: readonly EffectType[] = ["energy_gain", "energy_regen", "energy_steal", "energy_block", "draw_boost", "draw_reduction", "discard_burn"];

// Passive info for UI tooltips
export const PASSIVE_INFO: Record<SinType, { name: string; description: string; icon: string }> = {
  wrath: { name: "VENGEANCE", description: `Strike me and feel the wound twice. Reflects ${Math.round(WRATH_VENGEANCE_PCT * 100)}% of the damage back to the attacker.`, icon: "⚔" },
  sloth: { name: "ENDURANCE", description: "Patience is armor. Every rite the corruption you hold gives you ward and hurts every rival.", icon: "🛡" },
  greed: { name: "TAX", description: `Every wound you deal fills my coffers. ${Math.round(GREED_TAX_PCT * 100)}% of each third tick of damage becomes your ward.`, icon: "💰" },
  envy: { name: "JEALOUSY", description: `Your suffering looks good on you. A hit makes the target's worst curse ${Math.round(ENVY_JEALOUSY_PCT * 100)}% stronger.`, icon: "👁" },
  pride: { name: "HUBRIS", description: `Assert dominance. Seal the costliest card of the rite (ties count) and your damage, healing and ward are ${Math.round((PRIDE_HUBRIS_MULT - 1) * 100)}% stronger.`, icon: "👑" },
  lust: { name: "TEMPTATION", description: `Your pain is my pleasure. Damage over time heals you for ${Math.round(LUST_TEMPTATION_PCT * 100)}% of what it deals.`, icon: "❤" },
  gluttony: { name: "DEVOURER", description: "Consume their arsenal. Every 2 or 3 cards you burn at once give 1 corruption.", icon: "🔥" },
};

// Faction SWOT analysis for lobby info display
export const FACTION_SWOT: Record<SinType, {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  playstyle: string;
}> = {
  wrath: {
    strengths: ["Highest raw damage output", "Vengeance passive punishes attackers", "Many low-cost aggressive cards"],
    weaknesses: ["Low survivability — burns bright but burns out", "Self-damage cards are risky at low HP", "Weak shields and healing"],
    opportunities: ["Punish greedy players who stack effects", "Snowball early leads with relentless pressure"],
    threats: ["Sloth’s shields absorb your burst", "Lust heals through your damage ticks"],
    playstyle: "Aggressive berserker. Hit hard, hit fast, make them regret attacking you.",
  },
  sloth: {
    strengths: ["Strongest passive shields in the game", "AOE damage scales with energy reserves", "Excellent survivability and endurance"],
    weaknesses: ["Low direct damage output", "Slow to build momentum", "Energy drain cripples your passive"],
    opportunities: ["Outlast aggressive factions in long games", "Final Reckoning favors high-HP survivors"],
    threats: ["Pride’s burst bypasses gradual defenses", "Envy amplifies your afflictions"],
    playstyle: "Patient tank. Build shields, radiate AOE damage, and outlast everyone.",
  },
  greed: {
    strengths: ["Energy generation and resource advantage", "Tax passive creates shields from damage dealt", "Strong economy enables expensive combos"],
    weaknesses: ["Moderate direct damage", "Relies on compound ticks for Tax value", "Vulnerable to energy steal"],
    opportunities: ["Outvalue opponents over long games", "Fund expensive cards others can’t afford"],
    threats: ["Wrath’s burst kills before Tax generates value", "Gluttony burns your hand"],
    playstyle: "Resource engine. Tax everything, hoard energy, and buy your way to victory.",
  },
  envy: {
    strengths: ["Affliction amplification compounds damage", "Steal and copy opponent advantages", "Strong disruption and debuffs"],
    weaknesses: ["Needs existing afflictions to amplify", "Lower base damage than Wrath", "Weak self-sustain"],
    opportunities: ["Punish factions that stack effects", "Compound amplification snowballs in long games"],
    threats: ["Sloth’s shields resist affliction damage", "Gluttony’s discard burn removes your tools"],
    playstyle: "Saboteur. Steal what they have, amplify what hurts them, and watch them crumble.",
  },
  pride: {
    strengths: ["Hubris multiplier amplifies all effects", "Strong energy drain shuts down opponents", "High-cost cards with massive payoffs"],
    weaknesses: ["Expensive cards need energy to function", "Hubris only triggers on highest-cost plays", "Vulnerable when energy-starved"],
    opportunities: ["Dominate rounds with Hubris-boosted plays", "Energy drain locks opponents out of responses"],
    threats: ["Greed’s energy generation resists your drain", "Wrath’s low-cost aggression ignores your economy"],
    playstyle: "Dominator. Play the biggest card, drain their energy, and assert supremacy.",
  },
  lust: {
    strengths: ["Temptation passive heals through damage ticks", "Sustain and drain simultaneously", "Strong duo-target cards spread pressure"],
    weaknesses: ["Lowest per-hit damage", "Healing is tied to dealing damage", "Weak burst potential"],
    opportunities: ["Outlast burst factions through sustain", "Spread damage across multiple targets"],
    threats: ["Heal block shuts down your core mechanic", "Envy amplifies your own afflictions"],
    playstyle: "Sustain predator. Drain life from every wound you inflict and never stop.",
  },
  gluttony: {
    strengths: ["Discard burn destroys enemy hands", "Devourer passive converts burns to energy", "Strong AOE damage and self-healing"],
    weaknesses: ["Discard burn is less effective vs large hands", "Passive value drops in short games", "Predictable strategy"],
    opportunities: ["Starve opponents of options in late game", "Energy from burns funds expensive plays"],
    threats: ["Wrath kills you before burns matter", "Sloth’s draw boost resists hand destruction"],
    playstyle: "Consumer. Devour their cards, feast on the chaos, and grow stronger from the wreckage.",
  },
};

// Legacy compat (old constants kept for any UI references)
export const WRATH_FURY_BONUS_DAMAGE = 0;
export const WRATH_FURY_HEAL = 0;
export const SLOTH_ENDURANCE_SHIELD = 1;
export const GREED_AVARICE_ENERGY = 1;
export const ENVY_JEALOUSY_AMPLIFY = 1;
export const PRIDE_HUBRIS_SHIELD = 1;
export const LUST_TEMPTATION_HEAL = 1;
export const GLUTTONY_DEVOUR_ENERGY = 1;

// Legacy compat exports (some UI components still reference these)
export const STARTING_ENERGY = 2;
export const ENERGY_PER_ROUND = 1; // +1 per round
export const SLOTH_MAX_CARRYOVER = 0; // Removed in v4
export const WRATH_OVERCHARGE_HP_COST = 0; // Removed in v4
export const WRATH_OVERCHARGE_ENERGY_GAIN = 0; // Removed in v4
export const WRATH_SIPHON_RATE = 0; // Replaced by FURY passive
export const GREED_AVARICE_COST_THRESHOLD = 0; // Replaced by steal-based trigger
export const GREED_AVARICE_BONUS = 1;
export const ENVY_COVET_BONUS = 0; // Replaced by JEALOUSY passive

export function getBaseEnergyForRound(round: number): number {
  return Math.min(STARTING_ENERGY + (round - 1) * ENERGY_PER_TURN, MAX_ENERGY);
}

// ─── Turn Phase (Simultaneous Lock-In) ──────────────────────
/**
 * Simultaneous lock-in turn system:
 *
 *   SELECTION  — All players choose cards simultaneously. Each player
 *                selects 0-N cards from hand (limited by energy). Cards
 *                are "locked in" but hidden from opponents.
 *
 *   RESOLUTION — Cards resolve one-by-one in priority order:
 *                1. Smallest share of HP left plays first (ties: a draw that is new every rite)
 *                2. Within each player's locked cards: lowest cost first
 *                3. Skip-queue cards resolve before normal cards
 *
 *   ROUND_END  — Compound effects tick, energy refreshes, cards draw,
 *                round advances. Then back to SELECTION.
 */
export type TurnPhase = "selection" | "resolution" | "round_end";

/** A single locked-in card play (stored in games.locked_plays JSON) */
export interface LockedPlay {
  playerId: string;
  gamePlayerId: string;
  cardId: string;
  targetPlayerId?: string;
  /** Skip-queue cards resolve before normal cards */
  skipQueue?: boolean;
}

/** Selection timer duration in seconds (client-side visual countdown) */
export const SELECTION_TIMER_SECONDS = 10;

/** Server-side turn timer enforcement: auto-pass idle players after this many seconds (default) */
export const SERVER_TURN_TIMER_SECONDS = 12;

/**
 * Configurable turn timer options for lobby settings.
 * Each option has a label, value (seconds), and description.
 * The host selects one before starting the game.
 */
export const TIMER_OPTIONS = [
  { value: 10, label: "10s", description: "Competitive — think fast or perish" },
  { value: 15, label: "15s", description: "Standard — balanced judgment" },
  { value: 30, label: "30s", description: "Casual — contemplate your sins" },
] as const;

export type TimerOptionValue = typeof TIMER_OPTIONS[number]["value"];

/** Default turn timer if not configured in lobby */
export const DEFAULT_TURN_TIMER = 15;

// ─── Game State ──────────────────────────────────────────────
export type GameStatus = "lobby" | "draft" | "active" | "finished";

export interface PlayerState {
  id: string;
  gamePlayerId: string;
  username: string;
  seatIndex: number;
  /** Who goes first on equal HP this rite; lower is earlier (shared/turnOrder.ts). */
  tieRank?: number;
  chosenSin: SinType | null;
  currentHp: number;
  maxHp: number;
  isAlive: boolean;
  hand: string[];
  deckSize: number;
  discardSize: number;
  currentEnergy: number;
  maxEnergy: number;
  bonusEnergy: number;
  /** Cards this player has locked in for the current selection phase */
  lockedCards: LockedPlay[];
  /** Whether this player has confirmed their selection */
  hasLockedIn: boolean;
  /** Whether this player has consumed (banished) a card this round */
  consumedThisRound: boolean;
  /** Debt, vows and pacts on this seat (shared/riteRules.ts). */
  extras?: import("./riteRules").SeatExtras;
  /** The offering this player sealed this rite, if any (shared/offering.ts). */
  sealedOffering?: import("./offering").SealedOffering | null;
}

export interface ActiveEffect {
  id: string;
  targetPlayerId: string;
  sourcePlayerId: string;
  effectType: EffectType;
  baseValue: number;
  appliedAtRound: number;
  durationRounds: number;
  cardId: string;
  /** For compound effects: which tick we're on (0-based) */
  currentTick?: number;
  /** Compound pattern for tick scaling */
  compoundPattern?: CompoundPattern;
  /** Whether this affliction has been doubled (round 16+) */
  doubled?: boolean;
}

export interface GameState {
  id: string;
  roomCode: string;
  status: GameStatus;
  currentRound: number;
  /** @deprecated Kept for backward compat. In simultaneous mode, all players act at once. */
  currentPlayerIndex: number;
  /** Current turn phase: selection → resolution → round_end → selection */
  turnPhase: TurnPhase;
  /** All locked-in plays for the current round (populated during selection, consumed during resolution) */
  lockedPlays: LockedPlay[];
  players: PlayerState[];
  activeEffects: ActiveEffect[];
  winnerId: string | null;
  /** ISO timestamp deadline for selection phase — set when first player locks in (server-side timer enforcement) */
  selectionDeadline: string | null;
  /** Configured turn timer duration in seconds (set by host in lobby) */
  turnTimerSeconds: number;
  /** Whether the AI narrator is enabled for this game */
  aiNarrator: boolean;
  /** Whether the AI Sin Whisperer is enabled for this game */
  aiWhisperer: boolean;
}

// ─── Game Actions ────────────────────────────────────────────
export interface PlayCardAction {
  cardId: string;
  targetPlayerId?: string;
}

export interface GameLogEntry {
  id: string;
  playerId: string;
  actionType: string;
  actionData: Record<string, unknown>;
  roundNumber: number;
  timestamp: number;
}

// ─── Game Constants (v4) ────────────────────────────────────
export const MAX_ROUNDS = 20;
export const STARTING_HP = 333;
export const HAND_SIZE = 5;
export const MAX_HAND_SIZE = 10;
export const CARDS_PER_DECK = 30;
export const MAX_FACTION_CARDS = 64; // Pride has the most cards
export const ROUND_16_DOUBLING = 16; // All afflictions double at round 16
export const CATCHUP_HP_THRESHOLD = 133; // 40% of 333 HP
export const FINAL_RECKONING_ROUND = 20; // Round 20: all cards in hand played, highest HP wins

/**
 * @deprecated Use getCompoundTickValue() with pattern for compound cards.
 */
export function calculateEffectiveValue(baseValue: number, _currentRound: number): number {
  return Math.round(baseValue);
}

// ─── Catch-Up Mechanic (legacy compat) ──────────────────────
export type CatchupCondition =
  | "hp_less_than_target"
  | "hp_less_than_any_opponent"
  | "hp_below_threshold"
  | "hp_lowest";

export interface CatchupEffect {
  type: "bonus_damage" | "bonus_heal" | "bonus_debuff_all";
  bonusValue: number;
  bonusDuration?: number;
  condition: CatchupCondition;
}

// Legacy type aliases for backward compatibility
export type CardType = "compounding"; // All cards are compound in v4
export type TargetType = TargetMode; // Alias
