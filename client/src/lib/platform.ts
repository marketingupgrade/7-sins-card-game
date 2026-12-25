/**
 * Where the game is running.
 *
 * `vite build --mode app` makes the bundle that ships inside the iOS and
 * Android apps. There the page is served from the device, so anything that
 * talks to the website needs its full address. On the web both are what they
 * always were. IS_APP is a build-time constant: app-only code drops out of
 * the web bundle and the other way round.
 */
export const IS_APP = import.meta.env.MODE === "app";

const SITE = "https://www.7sinscardgame.com";

/** Prefix for calls to our own API. Empty on the web: same origin. */
export const API_BASE = IS_APP ? SITE : "";

/** The public address of the site, for links people share and email redirects. */
export const siteOrigin = () => (IS_APP ? SITE : window.location.origin);
