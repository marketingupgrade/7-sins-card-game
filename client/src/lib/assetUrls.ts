/**
 * Game asset URLs. Sources: OpenGameArt.org
 * Card Game Sounds: CC0 by HaelDB
 * Fantasy SFX Pack Vol 1: CC-BY 4.0 by JC Sounds
 * Painterly Spell Icons: CC-BY 3.0 by J. W. Bjerk (eleazzaar)
 */

// Sound effects ship with the site (client/public/sfx), like the icons below.
export const SFX_URLS = {
  ice_launch: "/sfx/ice_launch.mp3",
  draw: "/sfx/draw.mp3",
  ice_impact: "/sfx/ice_impact.mp3",
  passturn: "/sfx/passturn.mp3",
  shuffle: "/sfx/shuffle.mp3",
  playcard: "/sfx/playcard.mp3",
  fire_impact: "/sfx/fire_impact.mp3",
  fire_launch: "/sfx/fire_launch.mp3",
  error: "/sfx/error.mp3",
  tap: "/sfx/tap.mp3",
  heal_chime: "/sfx/heal_chime.mp3",
  shield_activate: "/sfx/shield_activate.mp3",
  electric_hit: "/sfx/electric_hit.mp3",
  dark_magic: "/sfx/dark_magic.mp3",
  energy_drain: "/sfx/energy_drain.mp3",
  sword_swing: "/sfx/sword_swing.mp3",
  teleport_in: "/sfx/teleport_in.mp3",
  // Made for this game: a blade drawn, and the one that lands.
  knife_draw: "/sfx/knife_draw.mp3",
  backstab: "/sfx/backstab.mp3",
} as const;

// Painterly icons ship with the site (client/public/icons): the CDN they used to
// load from started refusing every request.
export const ICON_URLS = {
  steal_envy: "/icons/steal_envy.webp",
  damage_greed: "/icons/damage_greed.webp",
  damage_envy: "/icons/damage_envy.webp",
  damage_wrath: "/icons/damage_wrath.webp",
  heal_generic: "/icons/heal_generic.webp",
  heal_sloth: "/icons/heal_sloth.webp",
  shield_generic: "/icons/shield_generic.webp",
  shield_wrath: "/icons/shield_wrath.webp",
  shield_sloth: "/icons/shield_sloth.webp",
  damage_sloth: "/icons/damage_sloth.webp",
  steal_greed: "/icons/steal_greed.webp",
  debuff_wrath: "/icons/debuff_wrath.webp",
  debuff_envy: "/icons/debuff_envy.webp",
  buff_wrath: "/icons/buff_wrath.webp",
  buff_generic: "/icons/buff_generic.webp",
  energy_generic: "/icons/energy_generic.webp",
  // Pride icons
  pride_crown: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-pride_crown-opt_0240571d.webp",
  damage_pride: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-damage_pride-opt_ef6395c1.webp",
  shield_pride: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-shield_pride-opt_a1908e31.webp",
  // Lust icons
  lust_charm: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-lust_charm-opt_1cc26245.webp",
  damage_lust: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-damage_lust-opt_98a30bb6.webp",
  heal_lust: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-heal_lust-opt_6cd0faa3.webp",
  // Gluttony icons
  gluttony_maw: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-gluttony_maw-opt_7c9c6a10.webp",
  damage_gluttony: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-damage_gluttony-opt_870f61dc.webp",
  shield_gluttony: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-shield_gluttony-opt_a3923775.webp",
  buff_gluttony: "https://xqotfmrlhqiayiyjijpl.supabase.co/storage/v1/object/public/assets/icon-buff_gluttony-opt_0c94a0a3.webp",
} as const;

export type SfxName = keyof typeof SFX_URLS;
export type IconName = keyof typeof ICON_URLS;

