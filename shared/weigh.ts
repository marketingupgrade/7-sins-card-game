/**
 * The Scales: starting HP that gives everyone at the table the same chance, for these sins with these exact decks.
 *
 * No sum of card values can do that: cards strengthen each other, and what a card is worth depends on who you face.
 * So the decks are weighed. They play each other tens of thousands of times (weighModule.ts: the rules of the game,
 * compiled), with starting HP nudged up and down. From who wins at which HP follows the HP at which everyone wins
 * equally often. The table keeps an average of 333 HP a head.
 */
import { STARTING_HP } from "./gameTypes";

/** Plays games at this HP, each nudged by up to `jitter`; per game the winning seat, then the HP of every seat. */
export type PlayGames = (hp: readonly number[], games: number, jitter: number, stage: number) => Promise<Int16Array[]>;

/** Nobody starts below this, whatever they bring. */
export const LOWEST_START = 60;

/** The last looks, right on the answer, by number of players. The last one is the longest and is cut short on a slow device. */
export const LAST_LOOKS: Record<number, readonly (readonly [games: number, jitter: number])[]> = {
  2: [[30000, 1.4], [120000, 1.4]],
  3: [[30000, 5], [40000, 3], [90000, 1.4]],
  4: [[30000, 5], [30000, 3], [60000, 1.4]],
};

/**
 * With three players the margin is the smallest and one hit point can shift the odds by half a point, so there the
 * answer itself is tried out: this many games with exactly that HP, and again with better HP if it was off by more
 * than `off` (up to `tries` times). The best one counts.
 */
const TRY_OUT: Record<number, { games: number; off: number; tries: number }> = { 3: { games: 80000, off: 0.003, tries: 4 } };

/** How much 1 HP moves the odds, roughly, by number of players: only where the fit starts. */
const PER_HP: Record<number, number> = { 2: 0.009, 3: 0.012, 4: 0.015 };

function solveLinear(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r;
    [m[i], m[best]] = [m[best], m[i]];
    for (let r = 0; r < n; r++) {
      if (r === i || m[i][i] === 0) continue;
      const f = m[r][i] / m[i][i];
      for (let c = i; c <= n; c++) m[r][c] -= f * m[i][c];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/**
 * Odds of seat k = exp(strength[k] + perHp[k] * (hp[k] - at[k])), fitted to who won (maximum likelihood, Newton).
 * `perHp` is pulled gently to what is usual, so few games cannot throw it off.
 */
export function fitOdds(samples: readonly Int16Array[], at: readonly number[], start: readonly number[], doubt = 0.35): { strength: number[]; perHp: number[] } {
  const n = at.length;
  const size = 2 * n;
  const x: number[] = [...at.map(() => 0), ...start];
  const pull = start.map((b) => 1 / (doubt * b) ** 2);
  for (let round = 0; round < 12; round++) {
    const g: number[] = new Array(size).fill(0);
    const h: number[][] = g.map(() => new Array(size).fill(0));
    const d = new Float64Array(n);
    const p = new Float64Array(n);
    for (const s of samples) {
      for (let o = 0; o + n < s.length; o += n + 1) {
        const won = s[o];
        if (won < 0) continue;
        let sum = 0;
        for (let k = 0; k < n; k++) {
          d[k] = s[o + 1 + k] - at[k];
          p[k] = Math.exp(x[k] + x[n + k] * d[k]);
          sum += p[k];
        }
        for (let k = 0; k < n; k++) {
          p[k] /= sum;
          const e = (k === won ? 1 : 0) - p[k];
          g[k] += e;
          g[n + k] += e * d[k];
        }
        for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) {
          const w = (k === j ? p[k] : 0) - p[k] * p[j];
          h[k][j] += w;
          h[k][n + j] += w * d[j];
          h[n + k][j] += w * d[k];
          h[n + k][n + j] += w * d[k] * d[j];
        }
      }
    }
    for (let k = 0; k < n; k++) {
      // Only differences in strength matter: hold the sum at 0.
      g[k] -= 1e-3 * x[k];
      h[k][k] += 1e-3;
      g[n + k] -= pull[k] * (x[n + k] - start[k]);
      h[n + k][n + k] += pull[k];
    }
    const step = solveLinear(h, g);
    let largest = 0;
    step.forEach((v, i) => {
      const cap = i < n ? 1.5 : start[i - n];
      const move = Math.max(-cap, Math.min(cap, v));
      x[i] += move;
      largest = Math.max(largest, Math.abs(i < n ? move : move * 50));
    });
    for (let k = 0; k < n; k++) x[n + k] = Math.max(start[k] * 0.15, x[n + k]);
    if (largest < 1e-5) break;
  }
  return { strength: x.slice(0, n), perHp: x.slice(n) };
}

/** The HP at which everyone's odds are equal, with the same average as the table should have. */
export function evenHp(at: readonly number[], fit: { strength: number[]; perHp: number[] }, average = STARTING_HP, furthest = Infinity): number[] {
  const n = at.length;
  // hp[k] = at[k] + (level - strength[k]) / perHp[k], and the level follows from the average.
  const width = fit.perHp.reduce((sum, b) => sum + 1 / b, 0);
  const now = at.reduce((sum, v, k) => sum + v - fit.strength[k] / fit.perHp[k], 0);
  const level = (average * n - now) / width;
  const moved = at.map((v, k) => v + Math.max(-furthest, Math.min(furthest, (level - fit.strength[k]) / fit.perHp[k])));
  return keepAverage(moved, average);
}

/** Nobody under the lowest start; what that costs is taken from the others. */
function keepAverage(hp: readonly number[], average: number): number[] {
  let out = [...hp];
  for (let i = 0; i < 6; i++) {
    out = out.map((v) => Math.max(LOWEST_START, v));
    const over = out.reduce((a, b) => a + b, 0) - average * out.length;
    const free = out.filter((v) => v > LOWEST_START).length;
    if (Math.abs(over) < 0.01 || free === 0) break;
    out = out.map((v) => (v > LOWEST_START ? v - over / free : v));
  }
  return out;
}

/** Whole numbers that still add up to the same total. */
export function wholeHp(hp: readonly number[]): number[] {
  const out = hp.map(Math.floor);
  const left = Math.round(hp.reduce((a, b) => a + b, 0)) - out.reduce((a, b) => a + b, 0);
  const order = hp.map((v, k) => [v - Math.floor(v), k] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; i < left; i++) out[order[i % order.length][1]]++;
  return out;
}

/**
 * Whole numbers that keep the odds even. A hit point can count three times as much for one player as for another,
 * so rounding goes by its worth: first the player for whom it counts most, then the others make up for that.
 * The total can end up a few HP off.
 */
export function fairHp(hp: readonly number[], perHp: readonly number[]): number[] {
  const most = perHp.indexOf(Math.max(...perHp));
  const extra = (Math.round(hp[most]) - hp[most]) * perHp[most];
  return hp.map((v, k) => Math.max(LOWEST_START, Math.round(k === most ? v : v + extra / perHp[k])));
}

/** Weigh the decks behind `play`. `guess` is where to begin; `share` says which part of the games there is time for (slow devices): asked before every long look, 0 = time is up. */
export async function weigh(players: number, play: PlayGames, guess?: readonly number[], share: (games: number) => number = () => 1): Promise<number[]> {
  const usual = PER_HP[players] ?? 0.012;
  let hp = guess ? [...guess] : new Array(players).fill(STARTING_HP);
  // What a hit point is worth to each player: more for someone who starts low.
  let worth: number[] = new Array(players).fill(usual);
  // Quick looks to get close, then one long look right on the answer: a single HP can matter there
  // (two players on full HP at rite 20), and a wide look would smooth that over.
  const looks: Array<[games: number, jitter: number, furthest: number]> = [[2000, 90, 170], [3000, 60, 120], [8000, 30, 60], [12000, 12, 30]];
  let asked = 0;
  for (const [games, jitter, furthest] of looks) {
    // Very uneven decks need HP far from the average, where a hit point counts differently: look again until it settles.
    for (let again = 0; again < 5; again++) {
      const at = wholeHp(hp);
      const fit = fitOdds(await play(at, games, jitter, asked++), at, worth);
      worth = fit.perHp.map((b) => Math.min(usual * 8, Math.max(usual * 0.3, b)));
      hp = evenHp(at, fit, STARTING_HP, furthest);
      if (hp.every((v, k) => Math.abs(v - at[k]) < Math.max(4, jitter * 0.8))) break;
    }
  }
  // Right on the answer. With more than two players a hit point counts for more close to the answer than further off,
  // so these looks are read together: the first ones tell what it is worth here, the last one settles it.
  const last = LAST_LOOKS[players] ?? LAST_LOOKS[2];
  const near: Int16Array[] = [];
  const check = TRY_OUT[players];
  for (let i = 0; i < last.length; i++) {
    const [games, jitter] = last[i];
    const at = fairHp(hp, worth);
    const seen = await play(at, Math.round(i === last.length - 1 ? games * Math.max(0.2, share(games)) : games), jitter, asked++);
    near.push(...seen);
    const fit = players > 2 ? fitOdds(near, at, worth, check ? 0.5 : 1) : fitOdds(seen, at, worth);
    hp = evenHp(at, fit, STARTING_HP, 60);
    if (players > 2 && !check && i === last.length - 2) worth = fit.perHp;
  }
  const answer = fairHp(hp, worth);
  if (!check) return answer;

  let best = answer;
  let least = Infinity;
  let next = answer;
  for (let i = 0; i < check.tries; i++) {
    const part = share(check.games);
    if (part < 0.25) break;
    const seen = await play(next, Math.round(check.games * part), 0, asked++);
    const wins = new Array(players).fill(0);
    let games = 0;
    for (const s of seen) for (let o = 0; o < s.length; o += players + 1) if (s[o] >= 0) { wins[s[o]]++; games++; }
    const off = Math.max(...wins.map((w) => Math.abs(w / games - 1 / players)));
    if (off < least) { least = off; best = next; }
    if (off <= check.off) break;
    // Everything seen so far together says where to go; at least one hit point, or nothing would change.
    near.push(...seen);
    const moved = fairHp(evenHp(next, fitOdds(near, next, worth, 0.5), STARTING_HP, 20), worth);
    if (moved.every((v, k) => v === next[k])) {
      moved[wins.indexOf(Math.max(...wins))]--;
      moved[wins.indexOf(Math.min(...wins))]++;
    }
    next = moved;
  }
  return best;
}
