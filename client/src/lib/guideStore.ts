/**
 * Guide storage — what a player has already been taught, kept in
 * localStorage. (The rules for what to teach are in riteFlow.ts.)
 */

const PREFIX = "7sins_coach_";
const DISABLED_KEY = "7sins_coaching_disabled";
const PLAYED_KEY = PREFIX + "any_game_played";
const INTRO_KEY = "7sins_quickstart_seen";

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function write(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "true" : "false");
  } catch {
    // Private mode / storage full: tips simply show again.
  }
}

export const isCoachingDisabled = () => read(DISABLED_KEY);
export const setCoachingDisabled = (disabled: boolean) => write(DISABLED_KEY, disabled);

/** No game finished on this device yet. */
export const isFirstGame = () => !read(PLAYED_KEY);
export const markGamePlayed = () => write(PLAYED_KEY, true);

export const isTipSeen = (id: string) => read(PREFIX + id);
export const markTipSeen = (id: string) => write(PREFIX + id, true);

export const isIntroSeen = () => read(INTRO_KEY);
export const markIntroSeen = () => write(INTRO_KEY, true);
