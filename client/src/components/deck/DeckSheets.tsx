/** Sheets and small controls for the deck builder. */
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/icons";
import type { CardDefinition } from "@shared/gameTypes";
import { CARD_ART_URLS } from "@/lib/cardArtUrls";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { getSinCssVar } from "@/lib/sinColors";
import type { PlanRole } from "@/lib/deckPlans";
import CardEffects from "@/components/CardEffects";

/** A bottom sheet on a phone, a centred box from `sm` up. Closes on Escape or a tap outside. */
export function Dialog({ title, onClose, children, foot, edge = "oklch(0.8 0.14 85 / 0.5)" }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
  edge?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-6" style={{ background: "oklch(0.05 0.01 280 / 0.75)" }} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl animate-in slide-in-from-bottom-8 fade-in duration-200"
        style={{ background: "oklch(0.11 0.015 40)", borderTop: `2px solid ${edge}`, paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        <div className="shrink-0 flex items-center justify-between gap-3 pl-4 pr-1.5 pt-1.5">
          <h2 className="text-xl font-black leading-tight text-foreground" style={{ fontFamily: "var(--font-heading)" }}>{title}</h2>
          <button onClick={onClose} aria-label="Close" className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-foreground/70 active:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pb-3">{children}</div>
        {foot && <div className="shrink-0 px-4 pt-3 border-t border-white/10">{foot}</div>}
      </div>
    </div>,
    document.body
  );
}

export function DeckCardSheet({ card, inDeck, full, role, onToggle, onClose }: {
  card: CardDefinition;
  inDeck: boolean;
  full: boolean;
  role?: PlanRole;
  onToggle: () => void;
  onClose: () => void;
}) {
  const sin = getSinCssVar(card.sin);
  const blocked = full && !inDeck;
  return (
    <Dialog
      title={card.name}
      onClose={onClose}
      edge={sin}
      foot={
        <button
          onClick={onToggle}
          disabled={blocked}
          data-sheet-toggle
          className="w-full h-12 rounded-lg text-base font-black uppercase tracking-wider disabled:opacity-40"
          style={{
            fontFamily: "var(--font-heading)",
            background: inDeck ? "transparent" : sin,
            border: `1.5px solid ${sin}`,
            color: inDeck ? "oklch(0.9 0.03 80)" : "oklch(0.12 0.02 40)",
          }}
        >
          {inDeck ? "Take out of deck" : blocked ? "Deck full" : "Add to deck"}
        </button>
      }
    >
      <div className="relative h-40 rounded-lg overflow-hidden mb-3">
        <img src={CARD_ART_URLS[card.id] ?? FACTION_PORTRAITS[card.sin]} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: "50% 30%" }} />
      </div>
      <p className="mb-2.5 text-sm text-foreground/75">
        Costs <b className="text-foreground">{card.cost}</b> corruption. {card.tier.charAt(0).toUpperCase() + card.tier.slice(1)}.
        {card.skipQueue && " Lands before other cards."}
        {role && <span className="block font-bold" style={{ color: "oklch(0.86 0.12 85)" }}>In your plan: {role.name.toLowerCase()}.</span>}
      </p>
      <CardEffects card={card} />
    </Dialog>
  );
}

/** One question, its answers as chips that wrap: nothing to scroll sideways. */
export function Choices({ label, value, options, onChange, color }: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  color: string;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-bold text-foreground/60">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              onClick={() => onChange(o.value)}
              aria-pressed={on}
              className="h-9 px-3 rounded-lg text-[13px] font-semibold touch-manipulation"
              style={{ background: on ? color : "oklch(1 0 0 / 0.06)", color: on ? "oklch(0.12 0.02 40)" : "oklch(0.88 0.02 80)" }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
