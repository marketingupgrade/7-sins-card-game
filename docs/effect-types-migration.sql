-- Let the game store every effect type the engine writes.
--
-- Run once in the Supabase SQL editor of the game's project (the one the site
-- uses, VITE_SUPABASE_URL). Safe to run twice.
--
-- Why: active_effects.effect_type carries a CHECK constraint from an early
-- version of the game that still lists the old names ("shield", "heal",
-- "debuff", ...). The engine has written "shield_gain", "heal_gain",
-- "self_damage" and the rest since March 2026, and the database has refused
-- every one of them: only "damage" rows were stored. In play that means
--   * shields never exist (cards, Sloth's ENDURANCE, Greed's TAX),
--   * heals, self-damage, steals and energy cards land once and never compound,
--   * blocks are never recorded.
-- The engine ignored the refusals, so nothing showed it.
--
-- NOT VALID leaves old rows from finished games alone and checks new writes only.

alter table public.active_effects
  drop constraint if exists active_effects_effect_type_check;

alter table public.active_effects
  add constraint active_effects_effect_type_check
  check (effect_type in (
    'damage',
    'self_damage',
    'heal_gain',
    'heal_steal',
    'heal_block',
    'shield_gain',
    'shield_steal',
    'shield_block',
    'energy_gain',
    'energy_steal',
    'energy_block',
    'affliction_amplify',
    'affliction_transfer',
    'discard_burn',
    'energy_regen',
    'draw_boost',
    'draw_reduction'
  )) not valid;
