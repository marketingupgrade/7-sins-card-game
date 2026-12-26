/**
 * AppHome — the title screen of the iOS and Android apps.
 *
 * The website's home page sells the game to strangers. Someone who installed
 * it wants to play: name, Play, and the other rooms of the house.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { BookOpen, Castle, Layers, Library, Swords } from "@/components/icons";
import type { SinType } from "@shared/gameTypes";
import EmberField from "@/components/EmberField";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import { useRoomEntry } from "@/hooks/useRoomEntry";

const SINS = Object.keys(FACTION_PORTRAITS) as SinType[];
const HEAD = { fontFamily: "var(--font-heading)" };

const ROOMS = [
  { href: "/practice", label: "First lesson", note: "A guided duel", icon: Swords },
  { href: "/campaign", label: "Campaign", note: "Face the seven bosses", icon: Castle },
  { href: "/deck-builder", label: "Decks", note: "Choose how you win", icon: Layers },
  { href: "/collection", label: "Cards", note: "All 424 of them", icon: Library },
];

export default function AppHome() {
  const room = useRoomEntry();
  const [joining, setJoining] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  // A different sin greets you each time the app opens.
  const sin = useMemo(() => SINS[Math.floor(Math.random() * SINS.length)], []);

  useEffect(() => {
    const set = () => setOnline(navigator.onLine);
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    return () => { window.removeEventListener("online", set); window.removeEventListener("offline", set); };
  }, []);

  return (
    // The art runs up under the status bar.
    <main className="relative flex flex-col overflow-hidden bg-background" style={{ marginTop: "calc(-1 * var(--app-top, 0px))", minHeight: "calc(100dvh - var(--app-bottom, 0px))" }} data-app-home>
      <div className="absolute inset-x-0 top-0 h-[62%] pointer-events-none">
        <img src={FACTION_PORTRAITS[sin]} alt="" className="w-full h-full object-cover" style={{ objectPosition: "50% 20%" }} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, oklch(0.06 0.01 30 / 0.35), transparent 30%, oklch(0.06 0.01 30 / 0.7) 65%, var(--background) 100%)" }} />
      </div>
      <EmberField />

      <div className="relative z-10 flex-1 w-full max-w-md mx-auto flex flex-col justify-end px-5 pt-[72px] pb-5">
        <h1 className="text-center text-[44px] leading-[0.95] font-black text-foreground" style={{ ...HEAD, textShadow: "0 2px 18px #000" }}>
          7 Deadly Sins
        </h1>
        <p className="mt-2 text-center text-base text-foreground/75" style={{ fontFamily: "var(--font-body)", textShadow: "0 1px 6px #000" }}>
          Every card you play keeps growing.
        </p>

        {!online && (
          <p role="status" className="mt-4 rounded-lg px-3 py-2.5 text-sm text-center" style={{ background: "oklch(0.25 0.06 50)", color: "oklch(0.92 0.06 80)" }}>
            You're offline. The game needs a connection to play.
          </p>
        )}

        <label className="mt-6 block">
          <span className="sr-only">Your name</span>
          <input
            value={room.username}
            onChange={(e) => room.setUsername(e.target.value)}
            maxLength={20}
            placeholder="Your name, sinner"
            autoCapitalize="words"
            autoComplete="nickname"
            className="w-full h-12 px-4 rounded-lg text-center text-lg text-foreground placeholder:text-foreground/45 border border-white/20 focus:border-amber-400/60 focus:outline-none"
            style={{ ...HEAD, background: "oklch(0.08 0.01 30 / 0.8)" }}
          />
        </label>

        <button
          onClick={room.handleCreate}
          disabled={room.isCreating || !online}
          data-app-play
          className="mt-2.5 h-14 rounded-lg text-xl font-black uppercase tracking-[0.12em] disabled:opacity-50 touch-manipulation"
          style={{ ...HEAD, background: "linear-gradient(135deg, oklch(0.78 0.15 85), oklch(0.62 0.18 62))", color: "oklch(0.10 0.02 70)" }}
        >
          {room.isCreating ? "Opening the doors" : "Play"}
        </button>

        {joining ? (
          <form className="mt-2.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void room.handleJoin(); }}>
            <input
              value={room.roomCode}
              onChange={(e) => room.setRoomCode(e.target.value.toUpperCase())}
              maxLength={8}
              autoFocus
              autoCapitalize="characters"
              autoCorrect="off"
              aria-label="Room code"
              placeholder="Room code"
              className="min-w-0 flex-1 h-12 px-3 rounded-lg text-center text-lg tracking-[0.2em] text-foreground placeholder:tracking-normal placeholder:text-foreground/45 border border-white/20 focus:border-amber-400/60 focus:outline-none"
              style={{ background: "oklch(0.08 0.01 30 / 0.8)" }}
            />
            <button type="submit" disabled={room.isJoining || !online} className="h-12 px-5 rounded-lg text-sm font-black uppercase border border-amber-400/50 text-amber-200 disabled:opacity-50" style={HEAD}>
              Join
            </button>
          </form>
        ) : (
          <button onClick={() => setJoining(true)} data-app-join className="mt-2.5 h-12 rounded-lg text-sm font-bold text-foreground/85 border border-white/20 touch-manipulation" style={{ background: "oklch(0.08 0.01 30 / 0.6)" }}>
            Join a friend's room
          </button>
        )}
        {room.error && <p role="alert" className="mt-2.5 text-center text-sm" style={{ color: "oklch(0.8 0.14 40)" }}>{room.error}</p>}

        <nav className="mt-5 grid grid-cols-2 gap-2">
          {ROOMS.map((r) => (
            <Link key={r.href} href={r.href} className="flex items-center gap-3 rounded-lg px-3 py-2.5 border border-white/10" style={{ background: "oklch(0.10 0.015 40 / 0.85)" }}>
              <r.icon className="w-5 h-5 shrink-0" style={{ color: "oklch(0.8 0.14 80)" }} />
              <span className="min-w-0">
                <b className="block text-[15px] leading-tight text-foreground" style={HEAD}>{r.label}</b>
                <span className="block text-[13px] leading-tight text-foreground/60">{r.note}</span>
              </span>
            </Link>
          ))}
        </nav>
        <Link href="/how-to-play" className="mt-3 h-11 flex items-center justify-center gap-2 text-sm text-foreground/70">
          <BookOpen className="w-4 h-4" /> How to play
        </Link>
      </div>
    </main>
  );
}
