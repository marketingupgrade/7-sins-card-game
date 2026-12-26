/**
 * Starting HP for a table: weighed when the decks can be weighed, from the table of averages (scales.ts) when not.
 * `hands` are the threads that play; without any, the games are played right here with a breath in between.
 */
import { startingHp } from "./scales";
import { LAST_LOOKS, weigh, type PlayGames } from "./weigh";
import { GAMES_PER_CALL, WeighTable, canWeigh, type TableSeat } from "./weighTable";

/** Something that plays games at one table: a worker in the browser, or this thread. */
export interface Hand {
  play(hp: readonly number[], games: number, jitter: number, seed: number): Promise<Int16Array>;
}

/** Nobody waits longer than about this for the long look; a slow device plays fewer games. */
const LONG_LOOK_MS = 4000;

const seed = () => 1 + Math.floor(Math.random() * 2 ** 31);
const now = () => (typeof performance === "undefined" ? Date.now() : performance.now());

export async function handHere(seats: readonly TableSeat[]): Promise<Hand> {
  const table = await WeighTable.open(seats);
  return {
    async play(hp, games, jitter, s) {
      await new Promise((next) => setTimeout(next, 0));
      return table.play(hp, games, jitter, s);
    },
  };
}

/** Games shared out over the hands in small portions, so a slow one does not hold up the rest. */
function shareOut(hands: readonly Hand[], pace: { perMs: number }): PlayGames {
  return async (hp, games, jitter) => {
    const portion = Math.min(GAMES_PER_CALL, Math.max(500, Math.ceil(games / (hands.length * 6))));
    const out: Int16Array[] = [];
    let left = games;
    const start = now();
    await Promise.all(hands.map(async (hand) => {
      while (left > 0) {
        const take = Math.min(portion, left);
        left -= take;
        out.push(await hand.play(hp, take, jitter, seed()));
      }
    }));
    pace.perMs = games / Math.max(1, now() - start);
    return out;
  };
}

export async function weighDecks(seats: readonly TableSeat[], open: () => Promise<Hand[]> = async () => [await handHere(seats)]): Promise<number[]> {
  const guess = startingHp(seats.map((s) => s.sin), seats.map((s) => s.deck));
  if (!canWeigh(seats)) return guess;
  try {
    const pace = { perMs: 0 };
    const play = shareOut(await open(), pace);
    const affordable = () => Math.min(1, Math.max(0.15, (pace.perMs * LONG_LOOK_MS) / LAST_LOOKS[seats.length][LAST_LOOKS[seats.length].length - 1][0]));
    return await weigh(seats.length, play, guess, affordable);
  } catch (e) {
    console.warn("[scales] could not weigh the decks, using the averages:", e instanceof Error ? e.message : e);
    return guess;
  }
}
