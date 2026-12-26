/** A sin's crest and an effect's glyph, lit in that sin's colour. */
import type { EffectType } from "@shared/gameTypes";
import Icon, { type IconName } from "./Icon";
import { RUNE, runeOf } from "./EffectRune";

interface CrestProps {
  sin?: string | null;
  className?: string;
  size?: number;
  glow?: boolean;
}

export function SinCrest({ sin, className, size, glow }: CrestProps) {
  const name = (sin && sin in RUNE ? sin : "wrath") as IconName;
  const { core, glow: light } = runeOf(name);
  return <Icon name={name} size={size} className={className} glow={glow ? light : undefined} style={{ color: core }} />;
}

/** Every effect type has a glyph of the same name. */
export function EffectGlyph({ type, sin, className, size }: CrestProps & { type: EffectType }) {
  return <Icon name={type as IconName} size={size} className={className} style={{ color: runeOf(sin).core }} />;
}
