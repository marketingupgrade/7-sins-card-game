/** The Scales in the browser: a few workers play the decks against each other (shared/weighDecks.ts). */
import { handHere, weighDecks, type Hand } from "@shared/weighDecks";
import type { TableSeat } from "@shared/weighTable";
import type { WeighRequest } from "./weigh.worker";

const ask = (worker: Worker, request: WeighRequest) =>
  new Promise<any>((resolve, reject) => {
    worker.onmessage = (e) => (e.data?.error ? reject(new Error(e.data.error)) : resolve(e.data));
    worker.onerror = () => reject(new Error("worker failed"));
    worker.postMessage(request);
  });

export async function weighAtTable(seats: readonly TableSeat[]): Promise<number[]> {
  const workers: Worker[] = [];
  try {
    return await weighDecks(seats, async () => {
      try {
        // One core stays free for the screen; more than four hardly helps.
        const threads = Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
        for (let i = 0; i < threads; i++) workers.push(new Worker(new URL("./weigh.worker.ts", import.meta.url), { type: "module" }));
        await Promise.all(workers.map((w) => ask(w, { seats })));
        return workers.map((w): Hand => ({ play: (hp, games, jitter, seed) => ask(w, { hp, games, jitter, seed }) }));
      } catch {
        return [await handHere(seats)]; // no workers here: this thread does it, a little slower
      }
    });
  } finally {
    workers.forEach((w) => w.terminate());
  }
}
