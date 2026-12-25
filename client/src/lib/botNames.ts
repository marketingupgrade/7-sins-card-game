/**
 * Phantom names.
 *
 * There used to be a list of fifteen, so three phantoms a game meant the
 * same handful of names every night. Names are now put together from two
 * parts (1,600 combinations) and never repeat inside one game.
 */

const FIRST = [
  "Glitch", "Pixel", "Buffer", "Chaos", "Lazy", "Silicon", "Rage", "Null",
  "Kernel", "Cache", "Byte", "Void", "Static", "Lag", "Ping", "Bug",
  "Patch", "Proxy", "Modem", "Crash", "Stack", "Heap", "Loop", "Async",
  "Sudo", "Root", "Regex", "Cron", "Token", "Cookie", "Captcha", "Spam",
  "Popup", "Firewall", "Malware", "Trojan", "Daemon", "Vapor", "Neon", "Beta",
];

const SECOND = [
  "Demon", "Peasant", "Overlord", "Sinner", "Goblin", "Wraith", "Prophet", "Heretic",
  "Monk", "Priest", "Gremlin", "Lurker", "Reaper", "Saint", "Martyr", "Pilgrim",
  "Baron", "Witch", "Oracle", "Vicar", "Hermit", "Zealot", "Ghoul", "Jester",
  "Hound", "Bishop", "Acolyte", "Warden", "Bandit", "Imp", "Cultist", "Banshee",
  "Scribe", "Abbot", "Squire", "Vandal", "Tyrant", "Usurper", "Fiend", "Mystic",
];

export const BOT_NAME_COMBINATIONS = FIRST.length * SECOND.length;

/**
 * A name no one in `taken` already has. Comparison ignores case.
 * `rng` is injectable so tests can drive it.
 */
export function randomBotName(taken: Iterable<string> = [], rng: () => number = Math.random): string {
  const used = new Set(Array.from(taken, (n) => n.toLowerCase()));
  const pick = <T,>(list: T[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  for (let attempt = 0; attempt < 50; attempt++) {
    const name = pick(FIRST) + pick(SECOND);
    if (!used.has(name.toLowerCase())) return name;
  }
  // Fifty collisions in a row means rng is stuck; walk the list instead.
  for (const a of FIRST) for (const b of SECOND) {
    if (!used.has((a + b).toLowerCase())) return a + b;
  }
  return `Phantom${used.size + 1}`;
}
