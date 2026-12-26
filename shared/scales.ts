/**
 * What each player starts with on average, from the sins and the decks at the table. It is an estimate: at the start
 * of a real game the decks themselves are weighed (weighDecks.ts), and this is where the weighing begins.
 *
 *   starting HP = 333 + (what this sin gets in this line-up, with random decks)
 *                     - (worth of this deck - average worth of the decks at the table)
 *
 * The worth of a deck is a plain sum: every card has a value in HP (CARD_WORTH), one for each table size,
 * counted from the average card of its sin. The lobby, the deck builder and the balance pages show this estimate.
 *
 * SCALES and CARD_WORTH are measured in simulated games (scaleData.ts). Change a card or a passive and they
 * are out of date; the weighing itself is not, it reads the cards as they are.
 */
import type { SinType } from "./gameTypes";
import { CARDS_PER_DECK, STARTING_HP } from "./gameTypes";
import { CARD_WORTH, SCALES } from "./scaleData";
import { LOWEST_START } from "./weigh";

export const SIN_ORDER: readonly SinType[] = ["wrath", "sloth", "greed", "envy", "pride", "lust", "gluttony"];

export { LOWEST_START };

/** The same line-up has one name, whoever sits where. */
export function lineupKey(sins: readonly SinType[]): string {
  return [...sins].sort((a, b) => SIN_ORDER.indexOf(a) - SIN_ORDER.indexOf(b)).join("+");
}

/** What a deck is worth in HP at a table of this size. A deck that is not full counts as if it were. */
export function deckWorth(cardIds: readonly string[], players: number): number {
  const known = cardIds.filter((id) => CARD_WORTH[id]);
  if (known.length === 0) return 0;
  const size = Math.min(Math.max(players, 2), 4) - 2;
  const sum = known.reduce((total, id) => total + CARD_WORTH[id][size], 0);
  return (sum * CARDS_PER_DECK) / known.length;
}

/** Starting HP of each player, in the order given. Without decks: what the line-up alone says. */
export function startingHp(sins: readonly SinType[], decks?: readonly (readonly string[])[]): number[] {
  const row = SCALES[lineupKey(sins)];
  const kinds = SIN_ORDER.filter((s) => sins.includes(s));
  const worth = sins.map((_, i) => (decks ? deckWorth(decks[i] ?? [], sins.length) : 0));
  const average = worth.reduce((a, b) => a + b, 0) / Math.max(1, sins.length);
  return sins.map((s, i) => Math.max(LOWEST_START, Math.round(STARTING_HP + (row ? row[kinds.indexOf(s)] : 0) - (worth[i] - average))));
}
