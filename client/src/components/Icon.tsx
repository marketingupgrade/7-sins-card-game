/**
 * The game's own icon set: eighty glyphs drawn for it, one per effect, sin,
 * action and menu item. They live in one SVG file and take the colour of the
 * text around them, so any of them can be lit in any sin's colour.
 *
 *   <Icon name="sacrifice" size={20} />
 */
import { forwardRef, type CSSProperties, type SVGProps } from "react";
import sheetUrl from "@/assets/icons/game-icons.svg?no-inline";

export type IconName =
  // effects
  | "damage" | "self_damage" | "heal_gain" | "heal_steal" | "shield_gain" | "shield_steal" | "energy_gain" | "energy_steal"
  | "heal_block" | "shield_block" | "energy_block" | "affliction_amplify" | "affliction_transfer" | "discard_burn"
  | "energy_regen" | "draw_boost" | "draw_reduction"
  // sins
  | "wrath" | "sloth" | "greed" | "envy" | "pride" | "lust" | "gluttony"
  // actions
  | "sacrifice" | "vow" | "pact" | "betrayal" | "debt" | "seal" | "abstain" | "target"
  // interface
  | "log" | "rules" | "sound" | "sound_off" | "music" | "music_off" | "sort" | "leave" | "menu" | "close" | "back" | "forward"
  | "copy" | "check" | "settings" | "deck" | "add" | "phantom" | "eye" | "swords" | "campaign" | "practice" | "torch" | "key"
  | "chest" | "anvil" | "profile" | "calendar" | "community" | "crown" | "hourglass" | "search" | "filter" | "share"
  | "download" | "lock" | "tag" | "coins" | "candle" | "warning" | "skull" | "heart" | "corruption" | "tools" | "skip"
  | "replay" | "image" | "scales";

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name" | "ref"> {
  name: IconName;
  /** Width and height in px. Leave it out to size with classes. */
  size?: number | string;
  /** Degrees, for the arrows. */
  turn?: number;
  /** Mirror it left to right. */
  flip?: boolean;
  /** Light it in the text colour. */
  glow?: boolean | string;
  style?: CSSProperties;
}

const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon({ name, size, turn, flip, glow, style, className = "", ...rest }, ref) {
  const labelled = !!rest["aria-label"] || !!rest["aria-labelledby"];
  const transform = [turn ? `rotate(${turn}deg)` : "", flip ? "scaleX(-1)" : ""].filter(Boolean).join(" ");
  return (
    <svg
      ref={ref}
      viewBox="0 0 512 512"
      width={size ?? (className.includes("w-") ? undefined : "1em")}
      height={size ?? (className.includes("h-") ? undefined : "1em")}
      fill="currentColor"
      focusable="false"
      role={labelled ? "img" : undefined}
      aria-hidden={labelled ? undefined : true}
      data-icon={name}
      className={`shrink-0 ${className}`}
      {...rest}
      style={{
        ...(glow ? { filter: `drop-shadow(0 0 5px ${typeof glow === "string" ? glow : "currentColor"})` } : null),
        ...style,
      }}
    >
      {/* The turn sits inside, so a class that spins the icon still works. */}
      <g style={transform ? { transform, transformOrigin: "256px 256px" } : undefined}>
        <use href={`${sheetUrl}#${name}`} />
      </g>
    </svg>
  );
});

export default Icon;
