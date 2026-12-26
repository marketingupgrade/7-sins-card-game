/**
 * AllianceMoment — the board stops for this: two sinners become allies, keep
 * faith to the end, or one puts a knife in the other.
 *
 * Everyone at the table sees it. Only transform and opacity move.
 */
import { motion } from "framer-motion";
import type { PlayerState } from "@shared/gameTypes";
import { JOINT_LABEL, type RiteNote } from "@/lib/riteView";
import { FACTION_PORTRAITS } from "@/lib/factionPortraits";
import EffectRune, { runeOf } from "./EffectRune";
import Icon from "./Icon";

export const MOMENT_MS = { allied: 2100, honoured: 2100, backstab: 3000, joint: 2300 } as const;

function Portrait({ player, from, struck, narrow, name }: { player: PlayerState; from: -1 | 1; struck?: boolean; narrow?: boolean; name: string }) {
  const { core, glow } = runeOf(player.chosenSin);
  const art = FACTION_PORTRAITS[player.chosenSin ?? "wrath"];
  const face = "absolute inset-0 w-full h-full object-cover rounded-full";
  return (
    <motion.div
      className="flex flex-col items-center"
      initial={{ x: from * 90, opacity: 0 }}
      animate={struck ? { x: [from * 90, 0, 0, from * 16, 0], opacity: [0, 1, 1, 1, 1] } : { x: 0, opacity: 1 }}
      transition={struck ? { duration: 1.1, times: [0, 0.3, 0.62, 0.7, 1] } : { duration: 0.35, ease: "easeOut" }}
    >
      <div className="relative w-[29vw] h-[29vw] max-w-[190px] max-h-[190px] rounded-full" style={{ boxShadow: `0 0 0 3px ${core}, 0 0 44px ${glow}` }}>
        {struck ? (
          <>
            {/* The picture splits along the blade. */}
            <motion.img src={art} alt="" className={face} style={{ clipPath: "polygon(0 0, 62% 0, 38% 100%, 0 100%)" }} initial={{ x: 0, rotate: 0 }} animate={{ x: -7, rotate: -4 }} transition={{ delay: 0.72, duration: 0.18 }} />
            <motion.img src={art} alt="" className={face} style={{ clipPath: "polygon(62% 0, 100% 0, 100% 100%, 38% 100%)" }} initial={{ x: 0, rotate: 0 }} animate={{ x: 7, rotate: 4 }} transition={{ delay: 0.72, duration: 0.18 }} />
            <motion.span aria-hidden className="absolute inset-0 rounded-full" style={{ background: "oklch(0.35 0.2 25 / 0.55)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.55] }} transition={{ delay: 0.72, duration: 0.5 }} />
          </>
        ) : (
          <img src={art} alt="" className={face} />
        )}
      </div>
      <span className={`mt-3 ${narrow ? "max-w-[30vw] board:max-w-[210px] text-[13px]" : "max-w-[38vw] text-[15px]"} truncate board:text-lg font-bold text-foreground`} style={{ fontFamily: "var(--font-heading)" }}>{name}</span>
    </motion.div>
  );
}

export default function AllianceMoment({ note, players, viewerId }: { note: RiteNote | null; players: readonly PlayerState[]; viewerId?: string | null }) {
  const m = note?.moment;
  const a = m && players.find((p) => p.gamePlayerId === m.a);
  const b = m && players.find((p) => p.gamePlayerId === m.b);
  if (!note || !m || !a || !b) return null;
  const stab = m.kind === "backstab";
  const prey = m.kind === "joint" ? players.find((p) => p.gamePlayerId === m.on) : undefined;
  const label = (p: PlayerState) => (p.id === viewerId ? "You" : p.username);
  const sin = stab ? a.chosenSin : note.sin;
  const { core, glow } = runeOf(sin);
  const total = MOMENT_MS[m.kind] / 1000;
  return (
    <motion.div
      key={note.id}
      className="fixed inset-0 z-[160] pointer-events-none flex flex-col items-center justify-center px-4 overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: total, times: [0, 0.07, 0.86, 1] }}
      role="status"
      aria-label={note.text}
      data-alliance-moment={m.kind}
    >
      <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(ellipse 90% 55% at 50% 45%, color-mix(in oklch, ${glow} 24%, oklch(0.05 0.01 30 / 0.94)), oklch(0.04 0.01 30 / 0.96) 75%)` }} />
      {stab && (
        <motion.div aria-hidden className="absolute inset-0" style={{ background: "oklch(0.95 0.03 60)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }} transition={{ delay: 0.7, duration: 0.28 }} />
      )}
      <div className={`relative flex items-center justify-center ${prey ? "gap-[2vw] board:gap-10" : "gap-[7vw] board:gap-20"}`}>
        <Portrait player={a} from={-1} struck={stab && m.mutual} narrow={!!prey} name={label(a)} />
        {prey && <Portrait player={prey} from={1} struck narrow name={label(prey)} />}
        <Portrait player={b} from={1} struck={stab} narrow={!!prey} name={label(b)} />
        {!prey && <motion.span
          aria-hidden
          className="absolute left-1/2 top-[14.5vw] board:top-[95px] -ml-[13vw] -mt-[13vw] board:-ml-[85px] board:-mt-[85px]"
          style={{ color: core }}
          initial={stab ? { x: "-60vw", rotate: 90, opacity: 0 } : { scale: 2.2, opacity: 0 }}
          animate={stab ? { x: ["-60vw", "-8vw", "15vw"], rotate: 90, opacity: [0, 1, 1] } : { scale: 1, opacity: 1 }}
          transition={stab ? { delay: 0.45, duration: 0.3, times: [0, 0.4, 1], ease: "easeIn" } : { delay: 0.3, duration: 0.3 }}
        >
          <Icon name={stab ? "damage" : "pact"} className="w-[26vw] h-[26vw] board:w-[170px] board:h-[170px]" glow={glow} />
        </motion.span>}
      </div>
      <motion.div className="relative mt-7 flex flex-col items-center" initial={{ scale: stab ? 1.7 : 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: stab ? 0.74 : 0.35, duration: 0.2, ease: "easeOut" }}>
        <EffectRune sin={sin} size="xl" plate live className={stab ? "!text-[clamp(38px,12.5vw,84px)]" : ""}>
          {stab ? "Backstab" : prey ? "Together" : m.kind === "allied" ? "Allied" : "Faith kept"}
        </EffectRune>
        <span className="mt-4 text-[19px] board:text-2xl font-bold text-foreground text-center" style={{ fontFamily: "var(--font-heading)" }}>
          {stab
            ? m.mutual
              ? `Both lose ${m.stack} HP`
              : `${label(b)} ${b.id === viewerId ? "lose" : "loses"} ${m.stack} HP`
            : m.kind === "allied"
              ? "Your trust compounds now".replace("Your", note.mine ? "Your" : "Their")
              : prey
                ? `${label(prey)} ${prey.id === viewerId ? "take" : "takes"} ${JOINT_LABEL} damage from both`
                : m.heal ? `+${m.heal} HP each` : "Parted in peace"}
        </span>
        {stab && !m.mutual && !!m.drained && (
          <span className="mt-1 text-[15px] text-foreground/70">{label(a)} {a.id === viewerId ? "drain" : "drains"} {m.drained} HP. Traitor.</span>
        )}
      </motion.div>
    </motion.div>
  );
}
