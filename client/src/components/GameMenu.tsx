/**
 * GameMenu — everything on the phone board that is not the game itself,
 * behind one button: the battle log, the rules, sound, music, the order of
 * your hand, and the way out.
 */

import { memo, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import { ArrowUpDown, BookOpen, HelpCircle, LogOut, Menu, Music, Volume2 } from "@/components/icons";
import { soundEngine } from "@/lib/soundEngine";
import { musicEngine } from "@/lib/musicEngine";
import type { SortMode } from "./HandSorter";
import { Sheet } from "./RiteTray";

const SORTS: { mode: SortMode; label: string }[] = [
  { mode: "default", label: "As drawn" },
  { mode: "cost", label: "Cost" },
  { mode: "type", label: "Effect" },
  { mode: "recommended", label: "Best first" },
];

function Row({ icon, label, onClick, on }: { icon: ReactNode; label: string; onClick: () => void; on?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      role={on === undefined ? undefined : "switch"}
      aria-checked={on}
      className="w-full h-[52px] flex items-center gap-3 text-left text-[17px] text-foreground/90 border-b border-white/[0.07] last:border-b-0"
    >
      <span className="w-5 text-foreground/55">{icon}</span>
      <span className="flex-1">{label}</span>
      {on !== undefined && (
        <span className="w-11 h-6 rounded-full p-0.5 transition-colors" style={{ background: on ? "oklch(0.75 0.14 85)" : "oklch(1 0 0 / 0.14)" }}>
          <span className="block w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: on ? "translateX(20px)" : "none" }} />
        </span>
      )}
    </button>
  );
}

interface GameMenuProps {
  sortMode: SortMode;
  onSort: (mode: SortMode) => void;
  onLog: () => void;
  onRules: () => void;
  onLeave: () => void;
}

const GameMenu = memo(function GameMenu({ sortMode, onSort, onLog, onRules, onLeave }: GameMenuProps) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sound, setSound] = useState(soundEngine.enabled);
  const [music, setMusic] = useState(!musicEngine.isMuted());

  // Browsers only let audio load after a first touch.
  useEffect(() => {
    const load = () => soundEngine.preload();
    document.addEventListener("click", load, { once: true });
    return () => document.removeEventListener("click", load);
  }, []);

  const close = () => { setOpen(false); setLeaving(false); };
  const then = (fn: () => void) => () => { close(); fn(); };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menu"
        className="shrink-0 w-11 h-10 -mr-1.5 flex items-center justify-center text-foreground/75"
        data-game-menu
      >
        <Menu className="w-[22px] h-[22px]" />
      </button>
      <AnimatePresence>
        {open && (
          <Sheet name="menu" title={leaving ? "Leave this game?" : "Menu"} lead={leaving ? "The rite goes on without you." : undefined} color="oklch(0.84 0.14 85)" onClose={close}>
            {leaving ? (
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setLeaving(false)} className="flex-1 h-12 rounded-xl border border-white/15 text-base font-bold" style={{ fontFamily: "var(--font-heading)" }}>Stay</button>
                <button type="button" onClick={then(onLeave)} className="flex-1 h-12 rounded-xl text-base font-bold text-white" style={{ fontFamily: "var(--font-heading)", background: "oklch(0.5 0.2 27)" }} data-leave-confirm>Leave</button>
              </div>
            ) : (
              <>
                <Row icon={<BookOpen className="w-5 h-5" />} label="Battle log" onClick={then(onLog)} />
                <Row icon={<HelpCircle className="w-5 h-5" />} label="How to play" onClick={then(onRules)} />
                <Row icon={<Volume2 className="w-5 h-5" />} label="Sounds" on={sound} onClick={() => setSound(soundEngine.toggle())} />
                <Row icon={<Music className="w-5 h-5" />} label="Music" on={music} onClick={() => setMusic(!musicEngine.toggleMute())} />
                <div className="py-3 border-b border-white/[0.07]">
                  <div className="flex items-center gap-3 text-[17px] text-foreground/90">
                    <ArrowUpDown className="w-5 h-5 text-foreground/55" /> Sort my hand
                  </div>
                  <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                    {SORTS.map((s) => (
                      <button
                        key={s.mode}
                        type="button"
                        aria-pressed={sortMode === s.mode}
                        onClick={() => {
                          try { localStorage.setItem("7sins_sort_mode", s.mode); } catch { /* private mode */ }
                          onSort(s.mode);
                        }}
                        className="h-10 rounded-lg text-[14px]"
                        style={sortMode === s.mode ? { background: "oklch(0.8 0.14 85)", color: "oklch(0.15 0.02 80)", fontWeight: 700 } : { background: "oklch(1 0 0 / 0.06)" }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Row icon={<LogOut className="w-5 h-5" />} label="Leave game" onClick={() => setLeaving(true)} />
              </>
            )}
          </Sheet>
        )}
      </AnimatePresence>
    </>
  );
});

export default GameMenu;
