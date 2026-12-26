/**
 * Shown while the Scales weigh the decks at the start of a game (lib/weighDecks.ts): a second or so, longer on a slow phone.
 */
import { motion, useReducedMotion } from "framer-motion";
import type { SinType } from "@shared/gameTypes";
import { SinCrest } from "@/components/SinCrest";

const GOLD = "oklch(0.8 0.13 85)";
const DIM = "oklch(0.55 0.09 75)";
const HEAD = { fontFamily: "var(--font-heading)" } as const;

/** Where the pans hang from the beam, and how long the chains are. */
const ARM = 92;
const CHAIN = 74;

export function ScalesScreen({ sins }: { sins: readonly SinType[] }) {
  const still = useReducedMotion();
  const half = Math.ceil(sins.length / 2);
  const pans = [sins.slice(0, half), sins.slice(half)];
  // The beam swings wide, then less and less: that is the weighing. The pans turn back as far, so they keep hanging down.
  const swing = [0, -13, 10, -7, 5, -3, 2, -8, 0];
  const turn = (by: number) =>
    still ? null : (
      <animateTransform
        attributeName="transform" type="rotate" dur="5.2s" repeatCount="indefinite" calcMode="spline"
        values={swing.map((d) => d * by).join(";")} keySplines={swing.slice(1).map(() => "0.4 0 0.6 1").join(";")}
      />
    );
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-6 text-center"
      style={{ background: "radial-gradient(circle at 50% 38%, oklch(0.24 0.05 75) 0%, oklch(0.09 0.02 300) 62%)" }}
      role="status"
      data-weighing
    >
      <svg viewBox="-150 -40 300 250" className="w-full max-w-[340px]" aria-hidden>
        <defs>
          <linearGradient id="scales-gold" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="oklch(0.9 0.12 90)" />
            <stop offset="1" stopColor="oklch(0.5 0.1 70)" />
          </linearGradient>
        </defs>
        {/* pillar and foot */}
        <path d="M-5 0 L-3.5 168 L3.5 168 L5 0 Z" fill="url(#scales-gold)" />
        <path d="M-46 190 Q-40 170 -8 167 L8 167 Q40 170 46 190 Z" fill="url(#scales-gold)" />
        <g>
          {turn(1)}
          <path d={`M-${ARM + 6} 4 Q-50 -10 0 -5 Q50 -10 ${ARM + 6} 4 Q50 1 0 7 Q-50 1 -${ARM + 6} 4 Z`} fill="url(#scales-gold)" />
          {[-1, 1].map((side, i) => (
            <g key={side} transform={`translate(${side * ARM} 3)`}>
              <g>
                {turn(-1)}
                <path d={`M0 0 L-38 ${CHAIN} M0 0 L38 ${CHAIN}`} stroke={DIM} strokeWidth="1.6" fill="none" />
                <path d={`M-42 ${CHAIN} H42 Q30 ${CHAIN + 22} 0 ${CHAIN + 22} Q-30 ${CHAIN + 22} -42 ${CHAIN} Z`} fill="url(#scales-gold)" />
                <foreignObject x="-42" y={CHAIN - 37} width="84" height="38">
                  <div className="h-full flex items-end justify-center gap-0.5">
                    {pans[i].map((sin, k) => <SinCrest key={k} sin={sin} className={pans[i].length > 1 ? "w-7 h-7" : "w-9 h-9"} />)}
                  </div>
                </foreignObject>
              </g>
            </g>
          ))}
        </g>
        <circle cy="0" r="9" fill="url(#scales-gold)" />
        <circle cy="0" r="3.5" fill="oklch(0.2 0.05 60)" />
      </svg>
      <p className="mt-5 text-2xl font-black text-balance" style={{ ...HEAD, color: GOLD }}>The Scales weigh your decks</p>
      <p className="mt-2 max-w-[34ch] text-[15px] leading-snug text-foreground/75">
        They play each other thousands of times, so that everyone starts with the HP that gives an equal chance.
      </p>
    </motion.div>
  );
}
