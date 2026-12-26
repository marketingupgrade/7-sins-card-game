/** One thread of the Scales: keeps a table open and plays the games it is asked for. */
import { WeighTable, type TableSeat } from "@shared/weighTable";

export type WeighRequest = { seats: readonly TableSeat[] } | { hp: readonly number[]; games: number; jitter: number; seed: number };

let table: Promise<WeighTable> | null = null;

self.onmessage = async (event: MessageEvent<WeighRequest>) => {
  const ask = event.data;
  try {
    if ("seats" in ask) {
      table = WeighTable.open(ask.seats);
      await table;
      self.postMessage("ready");
      return;
    }
    if (!table) throw new Error("no table");
    const games = (await table).play(ask.hp, ask.games, ask.jitter, ask.seed);
    self.postMessage(games, { transfer: [games.buffer] });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : "failed" });
  }
};
