/**
 * The game's icons under the names the pages use. One place decides which
 * glyph stands for what.
 */
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes } from "react";
import Icon, { type IconName, type IconProps } from "./Icon";

export type GlyphProps = Omit<IconProps, "name">;
export type Glyph = ForwardRefExoticComponent<GlyphProps & RefAttributes<SVGSVGElement>>;

function glyph(name: IconName, preset: Pick<IconProps, "turn" | "flip"> = {}): Glyph {
  const G = forwardRef<SVGSVGElement, GlyphProps>((props, ref) => <Icon ref={ref} name={name} {...preset} {...props} />);
  G.displayName = `Glyph(${name})`;
  return G;
}

export const AlertTriangle = glyph("warning");
export const ArrowDown = glyph("back", { turn: -90 });
export const ArrowLeft = glyph("back");
export const ArrowRight = glyph("back", { flip: true });
export const ArrowUpDown = glyph("sort");
export const BookOpen = glyph("rules");
export const Bot = glyph("phantom");
export const Calendar = glyph("calendar");
export const Castle = glyph("campaign");
export const Check = glyph("check");
export const ChevronDown = glyph("forward", { turn: 90 });
export const ChevronLeft = glyph("forward", { flip: true });
export const ChevronRight = glyph("forward");
export const Clock = glyph("hourglass");
export const Coins = glyph("coins");
export const Copy = glyph("copy");
export const Crown = glyph("crown");
export const Download = glyph("download");
export const Eye = glyph("eye");
export const FastForward = glyph("skip");
export const Filter = glyph("filter");
export const Flame = glyph("affliction_amplify");
export const Github = glyph("tools");
export const GraduationCap = glyph("practice");
export const Heart = glyph("heart");
export const HelpCircle = glyph("rules");
export const Hourglass = glyph("hourglass");
export const ImageIcon = glyph("image");
export const Info = glyph("eye");
export const Layers = glyph("deck");
export const Library = glyph("chest");
export const Lightbulb = glyph("candle");
export const Loader2 = glyph("corruption");
export const Lock = glyph("lock");
export const LogIn = glyph("key");
export const LogOut = glyph("leave");
export const Menu = glyph("menu");
export const Music = glyph("music");
export const Play = glyph("swords");
export const Plus = glyph("add");
export const RotateCcw = glyph("replay");
export const Scale = glyph("scales");
export const Scroll = glyph("log");
export const Search = glyph("search");
export const Share2 = glyph("share");
export const Shield = glyph("shield_gain");
export const Skull = glyph("skull");
export const SlidersHorizontal = glyph("settings");
export const Sparkles = glyph("vow");
export const Sword = glyph("damage");
export const Swords = glyph("swords");
export const Tag = glyph("tag");
export const Target = glyph("target");
export const TrendingUp = glyph("sort");
export const Users = glyph("community");
export const Volume2 = glyph("sound");
export const VolumeX = glyph("sound_off");
export const Wallet = glyph("coins");
export const X = glyph("close");
export const XIcon = glyph("close");
export const Zap = glyph("energy_gain");
