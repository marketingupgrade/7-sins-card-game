/**
 * EffectTicks — one effect, spelled out: its name, who it hits, and every
 * tick as a bar. The long form of what the card face abbreviates; used
 * wherever a player asks for detail (card zoom, hover preview, effect list).
 */
import { memo } from "react";
import type { EffectType } from "@shared/gameTypes";
import { EFFECT_META } from "@/lib/effectMeta";
import CompoundBars from "./CompoundBars";

interface EffectTicksProps {
  type: EffectType;
  /** One value per tick, in the order they land. */
  values: readonly number[];
  /** Small print beside the name: who it hits, or which card it came from. */
  note?: string;
  /** Say in words what the effect does. */
  showHint?: boolean;
  /** Shared bar scale, so rows in one list can be compared. */
  scaleMax?: number;
  /** Most ticks of any row in the list: every row's first tick then lines up. */
  columns?: number;
}

const COL = 28;
const GAP = 4; // CompoundBars' gap at size md

const EffectTicks = memo(function EffectTicks({ type, values, note, showHint, scaleMax, columns = values.length }: EffectTicksProps) {
  const meta = EFFECT_META[type];
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0 pb-0.5">
        <p className="flex flex-wrap items-baseline gap-x-1.5 leading-tight" style={{ fontFamily: "var(--font-heading)" }}>
          <span className="text-sm font-black text-foreground">{meta.name}</span>
          {note && <span className="text-[11px] font-bold text-foreground/50">{note}</span>}
        </p>
        {showHint && <p className="mt-0.5 text-[11px] leading-snug text-foreground/55">{meta.hint}</p>}
      </div>
      <div className="shrink-0" style={{ width: columns * (COL + GAP) - GAP }}>
        <CompoundBars values={values} tone={meta.tone} size="md" height={26} colWidth={COL} barWidth={22} scaleMax={scaleMax} />
      </div>
    </div>
  );
});

export default EffectTicks;
