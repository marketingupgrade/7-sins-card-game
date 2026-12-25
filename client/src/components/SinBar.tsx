/**
 * SinBar — one bar of a card's compound chart, drawn as the sin itself.
 *
 *   wrath     coals that catch, then a blaze
 *   greed     a pile of coins, struck one by one
 *   envy      a coiled cobra that rises and spreads its hood
 *   pride     a marble column, crowned when it peaks
 *   lust      a laced bodice under a heart
 *   gluttony  rolls of fat, each growing a mouth of its own
 *   sloth     a candle melting in its sleep
 *
 * Each drawing is a function of its height only, and fills it exactly: the
 * top of the art is the value, so it still reads as a bar chart. Short bars
 * keep just the foot of the drawing (coals, one coin, a coil, a plinth).
 *
 * Space: x runs 0..w, y runs from 0 at the ground to -h at the top. The
 * gradients span the whole chart in that space, so taller bars reach the
 * hotter end. They are defined once per chart (SinBarDefs).
 *
 * Motion is CSS only (index.css, "sin bars"), and off unless the chart is
 * live: a hand holds up to ten cards, and only the one in focus may move.
 */
import type { ReactElement } from "react";
import type { SinName } from "@/lib/sinColors";

/** Colour of the numbers standing on each sin's bars. */
export const SIN_BAR_TEXT: Record<SinName, string> = {
  wrath: "oklch(0.82 0.16 55)",
  greed: "oklch(0.88 0.15 90)",
  envy: "oklch(0.83 0.19 148)",
  pride: "oklch(0.96 0.012 88)",
  lust: "oklch(0.83 0.15 352)",
  gluttony: "oklch(0.83 0.14 66)",
  sloth: "oklch(0.83 0.11 290)",
};

/** Light the bars throw on the card behind them. */
export const SIN_BAR_GLOW: Record<SinName, string> = {
  wrath: "oklch(0.62 0.22 35 / 0.38)",
  greed: "oklch(0.75 0.15 85 / 0.24)",
  envy: "oklch(0.62 0.19 150 / 0.26)",
  pride: "oklch(0.92 0.03 88 / 0.20)",
  lust: "oklch(0.62 0.21 352 / 0.30)",
  gluttony: "oklch(0.58 0.15 55 / 0.28)",
  sloth: "oklch(0.55 0.16 285 / 0.32)",
};

/** Vertical gradients per sin, foot to tip: [name, stops]. */
const RAMPS: Record<SinName, Record<string, string[]>> = {
  wrath: {
    a: ["oklch(0.36 0.15 24)", "oklch(0.52 0.21 27)", "oklch(0.62 0.23 32)"],
    b: ["oklch(0.60 0.22 32)", "oklch(0.70 0.20 46)", "oklch(0.79 0.17 62)"],
    c: ["oklch(0.80 0.17 70)", "oklch(0.90 0.16 92)", "oklch(0.97 0.09 100)"],
  },
  greed: {
    a: ["oklch(0.56 0.12 68)", "oklch(0.74 0.15 80)", "oklch(0.88 0.15 92)"],
    b: ["oklch(0.72 0.14 78)", "oklch(0.87 0.15 90)", "oklch(0.97 0.10 98)"],
  },
  envy: {
    a: ["oklch(0.34 0.10 160)", "oklch(0.50 0.16 154)", "oklch(0.66 0.20 148)"],
    b: ["oklch(0.52 0.13 152)", "oklch(0.72 0.18 142)", "oklch(0.90 0.18 128)"],
  },
  pride: {
    a: ["oklch(0.66 0.012 75)", "oklch(0.84 0.012 82)", "oklch(0.97 0.006 90)"],
    b: ["oklch(0.62 0.11 76)", "oklch(0.80 0.14 85)", "oklch(0.94 0.12 95)"],
  },
  lust: {
    a: ["oklch(0.34 0.13 352)", "oklch(0.54 0.21 354)", "oklch(0.72 0.19 356)"],
    b: ["oklch(0.62 0.17 350)", "oklch(0.80 0.13 354)", "oklch(0.93 0.06 350)"],
  },
  gluttony: {
    a: ["oklch(0.38 0.11 38)", "oklch(0.56 0.15 48)", "oklch(0.74 0.16 64)"],
    b: ["oklch(0.66 0.14 70)", "oklch(0.82 0.15 82)", "oklch(0.92 0.13 92)"],
  },
  sloth: {
    a: ["oklch(0.34 0.10 280)", "oklch(0.50 0.14 284)", "oklch(0.70 0.13 292)"],
    b: ["oklch(0.52 0.12 284)", "oklch(0.70 0.11 290)", "oklch(0.88 0.07 295)"],
  },
};

/** The chart's shared paint. Render once, next to the bars that use `uid`. */
export function SinBarDefs({ sin, uid, height }: { sin: SinName; uid: string; height: number }) {
  return (
    <svg width="0" height="0" aria-hidden className="absolute">
      <defs>
        {Object.entries(RAMPS[sin]).map(([name, stops]) => (
          <linearGradient key={name} id={`${uid}${name}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={-height}>
            {stops.map((c, i) => (
              <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        {/* Round shading, side to side: laid over anything cylindrical. */}
        <linearGradient id={`${uid}r`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.28" stopColor="#000" stopOpacity="0" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.58" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface DrawProps {
  w: number;
  h: number;
  /** Position in the chart: varies the drawing so no two bars are stamped. */
  seed: number;
  /** The chart's tallest, last bar: gets the flourish. */
  peak: boolean;
  /** Paint reference: p("a") → the chart's gradient "a". */
  p: (name: string) => string;
}

const INK = "oklch(0.13 0.03 30)";

/** A four-pointed glint. */
function Glint({ x, y, r, fill = "#fff" }: { x: number; y: number; r: number; fill?: string }) {
  const k = r * 0.18;
  return (
    <path
      className="sb-glint"
      fill={fill}
      d={`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`}
    />
  );
}

/** A tongue of fire between x0 and x1, `t` tall, its tip leaning by `lean`. */
function tongue(x0: number, x1: number, t: number, lean: number): string {
  const W = x1 - x0;
  const tip = (x0 + x1) / 2 + lean * W;
  return (
    `M${x0} 0C${x0 - W * 0.14} ${-t * 0.34} ${x0 + W * 0.36} ${-t * 0.5} ${tip} ${-t}` +
    `C${tip + W * 0.02} ${-t * 0.74} ${x1 + W * 0.16} ${-t * 0.42} ${x1} 0Z`
  );
}

function Wrath({ w, h, seed, peak, p }: DrawProps) {
  const u = w / 28;
  const flip = seed % 2 ? -1 : 1;
  const coal = Math.min(h * 0.55, 5 * u);
  const big = h > 12 * u;
  return (
    <>
      <g className="sb-flick">
        {big && <path d={tongue(0, w * 0.52, h * 0.7, -0.12 * flip)} fill={p("a")} />}
        {big && <path d={tongue(w * 0.46, w, h * 0.8, 0.16 * flip)} fill={p("a")} />}
        <path d={tongue(w * 0.06, w * 0.94, h, 0.1 * flip)} fill={p("a")} />
      </g>
      <g className="sb-flick sb-late">
        {big && <path d={tongue(w * 0.08, w * 0.44, h * 0.48, -0.1 * flip)} fill={p("b")} />}
        {big && <path d={tongue(w * 0.56, w * 0.93, h * 0.55, 0.14 * flip)} fill={p("b")} />}
        <path d={tongue(w * 0.2, w * 0.8, h * 0.76, 0.12 * flip)} fill={p("b")} />
      </g>
      <path className="sb-flick" d={tongue(w * 0.32, w * 0.69, h * (peak ? 0.56 : 0.44), 0.06 * flip)} fill={p("c")} />
      {/* Coals, with the fire showing through the cracks */}
      <path
        d={`M${-0.5 * u} 0Q${w * 0.02} ${-coal * 0.9} ${w * 0.2} ${-coal * 0.62}Q${w * 0.34} ${-coal * 1.05} ${w * 0.5} ${-coal * 0.55}Q${w * 0.68} ${-coal * 1.1} ${w * 0.82} ${-coal * 0.6}Q${w * 0.99} ${-coal * 0.8} ${w + 0.5 * u} 0Z`}
        fill={INK}
      />
      <path
        d={`M${w * 0.2} ${-coal * 0.62}L${w * 0.27} 0M${w * 0.5} ${-coal * 0.55}L${w * 0.46} 0M${w * 0.82} ${-coal * 0.6}L${w * 0.74} 0`}
        stroke="oklch(0.76 0.19 55)"
        strokeWidth={0.9 * u}
      />
      {/* Sparks thrown off the taller fires */}
      {h > 24 * u && (
        <g fill="oklch(0.88 0.16 85)" className="sb-rise">
          <circle cx={w * (flip > 0 ? 0.14 : 0.86)} cy={-h * 0.84} r={0.9 * u} />
          <circle cx={w * (flip > 0 ? 0.92 : 0.1)} cy={-h * 0.93} r={0.7 * u} />
          {peak && <circle cx={w * (flip > 0 ? 0.03 : 0.97)} cy={-h * 0.98} r={0.6 * u} />}
        </g>
      )}
    </>
  );
}

const COIN_JITTER = [0, 1.1, -0.8, 0.5, -1.2, 0.8, -0.3];

function Greed({ w, h, seed, peak, p }: DrawProps) {
  const u = w / 28;
  const ry = Math.min(2.9 * u, h * 0.3);
  const rx = w / 2 - 1.3 * u;
  const n = Math.max(1, Math.round((h - 2 * ry) / (4.4 * u)));
  const t = (h - 2 * ry) / n;
  const coins = Array.from({ length: n }, (_, k) => {
    const cx = w / 2 + (n === 1 ? 0 : COIN_JITTER[(k + seed * 3) % COIN_JITTER.length] * u);
    return { cx, y0: -ry - k * t, y1: -ry - (k + 1) * t };
  });
  const top = coins[n - 1];
  return (
    <>
      {coins.map(({ cx, y0, y1 }, k) => {
        const side = `M${cx - rx} ${y1}V${y0}A${rx} ${ry} 0 0 0 ${cx + rx} ${y0}V${y1}A${rx} ${ry} 0 0 1 ${cx - rx} ${y1}Z`;
        return (
          <g key={k}>
            <path d={side} fill={p("a")} />
            <path d={side} fill={p("r")} stroke="oklch(0.27 0.07 65)" strokeWidth={0.7 * u} />
            {/* The coin's own face, seen as a rim until something lands on it */}
            <ellipse cx={cx} cy={y1} rx={rx} ry={ry} fill={p("b")} stroke="oklch(0.36 0.09 68)" strokeWidth={0.6 * u} />
          </g>
        );
      })}
      <ellipse cx={top.cx} cy={top.y1} rx={rx * 0.68} ry={ry * 0.62} fill="none" stroke="oklch(0.56 0.12 72)" strokeWidth={0.8 * u} />
      <ellipse cx={top.cx} cy={top.y1} rx={rx * 0.2} ry={ry * 0.24} fill="oklch(0.56 0.12 72)" />
      {h > 18 * u && <Glint x={top.cx - rx * 0.62} y={top.y1 + t * 1.3} r={(peak ? 5 : 3) * u} />}
      {peak && h > 30 * u && <Glint x={top.cx + rx * 0.72} y={-h * 0.38} r={3.2 * u} fill="oklch(0.98 0.08 98)" />}
    </>
  );
}

function Envy({ w, h, seed, peak, p }: DrawProps) {
  const u = w / 28;
  const cx = w / 2;
  const hooded = h > 21 * u;
  const hood = hooded ? Math.min(h * 0.62, 25 * u) : 0;
  const body = h - hood;
  const n = Math.max(1, Math.round(body / (6.2 * u)));
  const t = body / n;
  const flip = seed % 2 ? -1 : 1;
  return (
    <>
      {/* Hood first: the neck disappears behind the top coil */}
      {hooded && (
        <g className="sb-sway">
          <path
            d={
              `M${cx - 4 * u} ${-body + t * 0.5}C${cx - 5 * u} ${-body - hood * 0.2} ${cx - 13.5 * u} ${-body - hood * 0.3} ${cx - 12.5 * u} ${-body - hood * 0.58}` +
              `C${cx - 11.5 * u} ${-body - hood * 0.86} ${cx - 6 * u} ${-h} ${cx} ${-h}` +
              `C${cx + 6 * u} ${-h} ${cx + 11.5 * u} ${-body - hood * 0.86} ${cx + 12.5 * u} ${-body - hood * 0.58}` +
              `C${cx + 13.5 * u} ${-body - hood * 0.3} ${cx + 5 * u} ${-body - hood * 0.2} ${cx + 4 * u} ${-body + t * 0.5}Z`
            }
            fill={p("a")}
            stroke="oklch(0.22 0.07 160)"
            strokeWidth={0.8 * u}
          />
          {/* Throat, with its belly scales */}
          <path
            d={`M${cx - 2.8 * u} ${-body + t * 0.4}C${cx - 3.4 * u} ${-body - hood * 0.3} ${cx - 5.6 * u} ${-body - hood * 0.4} ${cx - 4.4 * u} ${-body - hood * 0.6}H${cx + 4.4 * u}C${cx + 5.6 * u} ${-body - hood * 0.4} ${cx + 3.4 * u} ${-body - hood * 0.3} ${cx + 2.8 * u} ${-body + t * 0.4}Z`}
            fill={p("b")}
          />
          <path
            d={[0.12, 0.26, 0.4, 0.53].map((f) => `M${cx - 4 * u} ${-body - hood * f}H${cx + 4 * u}`).join("")}
            stroke="oklch(0.36 0.11 155)"
            strokeWidth={0.8 * u}
          />
          {/* Head */}
          <path
            d={`M${cx} ${-body - hood * 0.52}C${cx - 5 * u} ${-body - hood * 0.6} ${cx - 6.4 * u} ${-h + hood * 0.2} ${cx - 4 * u} ${-h + 1 * u}Q${cx} ${-h - 0.4 * u} ${cx + 4 * u} ${-h + 1 * u}C${cx + 6.4 * u} ${-h + hood * 0.2} ${cx + 5 * u} ${-body - hood * 0.6} ${cx} ${-body - hood * 0.52}Z`}
            fill={p("b")}
            stroke="oklch(0.24 0.08 160)"
            strokeWidth={0.8 * u}
          />
          <g className="sb-ember">
            <path d={`M${cx - 4.6 * u} ${-h + hood * 0.2}L${cx - 1.2 * u} ${-h + hood * 0.33}L${cx - 4 * u} ${-h + hood * 0.35}Z`} fill={peak ? "oklch(0.70 0.24 30)" : "oklch(0.93 0.18 105)"} stroke={INK} strokeWidth={0.5 * u} />
            <path d={`M${cx + 4.6 * u} ${-h + hood * 0.2}L${cx + 1.2 * u} ${-h + hood * 0.33}L${cx + 4 * u} ${-h + hood * 0.35}Z`} fill={peak ? "oklch(0.70 0.24 30)" : "oklch(0.93 0.18 105)"} stroke={INK} strokeWidth={0.5 * u} />
          </g>
          {peak && (
            <path
              d={`M${cx} ${-body - hood * 0.52}v${4 * u}m0 0l${-1.6 * u} ${2 * u}m${1.6 * u} ${-2 * u}l${1.6 * u} ${2 * u}`}
              stroke="oklch(0.64 0.24 22)"
              strokeWidth={0.9 * u}
              fill="none"
            />
          )}
        </g>
      )}
      {/* Coils, narrowing as they climb */}
      {Array.from({ length: n }, (_, k) => {
        const inset = n === 1 ? 0 : (k / n) * 4 * u;
        const y = -k * t;
        const tilt = Math.min(1.6 * u, t * 0.3) * (k % 2 ? -flip : flip);
        const d =
          `M${inset + t * 0.45} ${y}Q${inset - 0.4 * u} ${y - t * 0.1} ${inset} ${y - t * 0.55 + tilt * 0.4}Q${inset + 0.4 * u} ${y - t + tilt * 0.6} ${inset + t * 0.5} ${y - t + tilt * 0.4}` +
          `Q${cx} ${y - t - tilt} ${w - inset - t * 0.5} ${y - t}Q${w - inset + 0.4 * u} ${y - t} ${w - inset} ${y - t * 0.5}Q${w - inset} ${y} ${w - inset - t * 0.45} ${y}Z`;
        return (
          <g key={k}>
            <path d={d} fill={p("a")} />
            <path d={d} fill={p("r")} stroke="oklch(0.20 0.06 160)" strokeWidth={0.8 * u} />
            {/* Diamond scales along the coil */}
            <path
              d={[0.24, 0.42, 0.6, 0.78]
                .map((f) => `M${w * f - 1.5 * u} ${y - t * 0.5}l${1.5 * u} ${-t * 0.22}l${1.5 * u} ${t * 0.22}l${-1.5 * u} ${t * 0.22}Z`)
                .join("")}
              fill={p("b")}
            />
          </g>
        );
      })}
      {/* A short snake still watches */}
      {!hooded && h > 7 * u && (
        <g fill="oklch(0.93 0.18 105)">
          <circle cx={cx - 3 * u} cy={-h + t * 0.4} r={1.1 * u} />
          <circle cx={cx + 3 * u} cy={-h + t * 0.4} r={1.1 * u} />
        </g>
      )}
    </>
  );
}

function Pride({ w, h, peak, p }: DrawProps) {
  const u = w / 28;
  const cx = w / 2;
  const crowned = peak && h > 24 * u;
  const crown = crowned ? 9 * u : 0;
  const H = h - crown;
  const base = Math.min(H * 0.3, 4.4 * u);
  const cap = Math.min(H * 0.42, 7 * u);
  const half = w * 0.33;
  const shaft = H - base - cap;
  const line = "oklch(0.40 0.02 70)";
  return (
    <>
      {/* Plinth, two steps */}
      <rect x="0" y={-base * 0.5} width={w} height={base * 0.5} fill={p("a")} stroke={line} strokeWidth={0.5 * u} />
      <rect x={w * 0.07} y={-base} width={w * 0.86} height={base * 0.5} fill={p("a")} stroke={line} strokeWidth={0.5 * u} />
      {shaft > 0.5 && (
        <>
          <path d={`M${cx - half - 0.8 * u} ${-base}L${cx - half + 0.6 * u} ${-base - shaft}H${cx + half - 0.6 * u}L${cx + half + 0.8 * u} ${-base}Z`} fill={p("a")} />
          <path
            d={[-0.72, -0.36, 0, 0.36, 0.72].map((f) => `M${cx + f * half} ${-base - 0.8 * u}V${-base - shaft + 0.6 * u}`).join("")}
            stroke="oklch(0.38 0.02 70 / 0.6)"
            strokeWidth={1.2 * u}
            strokeLinecap="round"
          />
          <path d={`M${cx - half - 0.8 * u} ${-base}L${cx - half + 0.6 * u} ${-base - shaft}H${cx + half - 0.6 * u}L${cx + half + 0.8 * u} ${-base}Z`} fill={p("r")} />
          {/* A vein of gold where the marble has cracked under its own weight */}
          {shaft > 20 * u && (
            <path
              d={`M${cx - half * 0.7} ${-base - shaft * 0.72}l${3 * u} ${3 * u}l${-1 * u} ${3.5 * u}l${4 * u} ${4 * u}l${-0.6 * u} ${3 * u}`}
              fill="none"
              stroke={p("b")}
              strokeWidth={1 * u}
              strokeLinejoin="round"
            />
          )}
        </>
      )}
      {/* Capital: gold ring, scrolls, slab */}
      <rect x={cx - half} y={-base - shaft - cap * 0.2} width={half * 2} height={cap * 0.22} fill={p("b")} />
      <rect x={w * 0.1} y={-H + cap * 0.3} width={w * 0.8} height={cap * 0.5} fill={p("a")} />
      {[w * 0.13, w * 0.87].map((x, i) => (
        <g key={i} fill="none" stroke={line} strokeWidth={0.7 * u}>
          <circle cx={x} cy={-H + cap * 0.58} r={cap * 0.38} fill={p("a")} />
          <circle cx={x} cy={-H + cap * 0.58} r={cap * 0.15} fill={p("b")} stroke="none" />
        </g>
      ))}
      <rect x={0} y={-H} width={w} height={cap * 0.34} rx={0.5 * u} fill={p("a")} stroke={line} strokeWidth={0.5 * u} />
      {crowned && (
        <>
          <path
            d={`M${cx - 8 * u} ${-H}L${cx - 9.5 * u} ${-h + 2.4 * u}L${cx - 4.4 * u} ${-H - 4.4 * u}L${cx} ${-h}L${cx + 4.4 * u} ${-H - 4.4 * u}L${cx + 9.5 * u} ${-h + 2.4 * u}L${cx + 8 * u} ${-H}Z`}
            fill={p("b")}
            stroke="oklch(0.42 0.10 72)"
            strokeWidth={0.7 * u}
            strokeLinejoin="round"
          />
          <circle cx={cx} cy={-H - 2.6 * u} r={1.3 * u} fill="oklch(0.56 0.22 25)" />
          <circle cx={cx - 4.8 * u} cy={-H - 2 * u} r={0.8 * u} fill="oklch(0.62 0.16 250)" />
          <circle cx={cx + 4.8 * u} cy={-H - 2 * u} r={0.8 * u} fill="oklch(0.62 0.16 250)" />
          <Glint x={cx + 9.5 * u} y={-h + 2.4 * u} r={3.4 * u} />
        </>
      )}
    </>
  );
}

function Lust({ w, h, peak, p }: DrawProps) {
  const u = w / 28;
  const cx = w / 2;
  const dip = Math.min(6 * u, h * 0.32);
  // The waist only draws in once there is height to show it.
  const waist = Math.min(0.21, Math.max(0, (h / w - 0.5) * 0.24)) * w;
  const outline =
    `M0 0C0 ${-h * 0.2} ${waist} ${-h * 0.26} ${waist} ${-h * 0.44}C${waist} ${-h * 0.6} ${w * 0.03} ${-h * 0.64} ${w * 0.03} ${-h + dip}` +
    `C${w * 0.03} ${-h - dip * 0.33} ${cx - w * 0.05} ${-h - dip * 0.33} ${cx} ${-h + dip}` +
    `C${cx + w * 0.05} ${-h - dip * 0.33} ${w * 0.97} ${-h - dip * 0.33} ${w * 0.97} ${-h + dip}` +
    `C${w * 0.97} ${-h * 0.64} ${w - waist} ${-h * 0.6} ${w - waist} ${-h * 0.44}C${w - waist} ${-h * 0.26} ${w} ${-h * 0.2} ${w} 0Z`;
  const laced = h > 13 * u;
  const y0 = -2.4 * u;
  const y1 = -h + dip + 2.6 * u;
  const rows = laced ? Math.max(1, Math.round((y0 - y1) / (6.5 * u))) : 0;
  const step = rows ? (y0 - y1) / rows : 0;
  const pw = 3.4 * u;
  return (
    <>
      <path d={outline} fill={p("a")} />
      <path d={outline} fill={p("r")} stroke="oklch(0.26 0.10 350)" strokeWidth={0.8 * u} />
      {laced && (
        <>
          {/* Boning follows the waist */}
          <path
            d={`M${w * 0.2} 0Q${waist + w * 0.13} ${-h * 0.44} ${w * 0.22} ${-h + dip * 0.7}M${w * 0.8} 0Q${w - waist - w * 0.13} ${-h * 0.44} ${w * 0.78} ${-h + dip * 0.7}`}
            fill="none"
            stroke="oklch(0.28 0.11 350 / 0.7)"
            strokeWidth={0.8 * u}
          />
          {/* The laced gap */}
          <path d={`M${cx - pw} 0V${y1}L${cx} ${y1 - 2 * u}L${cx + pw} ${y1}V0Z`} fill="oklch(0.17 0.06 350)" />
          <path
            d={Array.from({ length: rows }, (_, k) => {
              const a = y0 - k * step;
              return `M${cx - pw} ${a}L${cx + pw} ${a - step}M${cx + pw} ${a}L${cx - pw} ${a - step}`;
            }).join("")}
            stroke={p("b")}
            strokeWidth={1.1 * u}
            strokeLinecap="round"
          />
        </>
      )}
      {/* Lace hem */}
      <path
        d={Array.from({ length: 5 }, (_, k) => `M${(k * w) / 5} 0a${w / 10} ${Math.min(2.4 * u, h * 0.3)} 0 0 1 ${w / 5} 0Z`).join("")}
        fill={p("b")}
        opacity="0.85"
      />
      {/* Satin shine on each cup */}
      {h > 9 * u && (
        <path
          d={`M${w * 0.12} ${-h + dip * 0.95}Q${w * 0.16} ${-h + dip * 0.25} ${w * 0.3} ${-h + dip * 0.2}M${w * 0.62} ${-h + dip * 0.6}Q${w * 0.67} ${-h + dip * 0.2} ${w * 0.77} ${-h + dip * 0.22}`}
          fill="none"
          stroke="oklch(0.98 0.03 350 / 0.8)"
          strokeWidth={1.2 * u}
          strokeLinecap="round"
        />
      )}
      {peak && h > 24 * u && <Heart x={cx} y={-h * 0.46} r={6.2 * u} fill={p("b")} />}
    </>
  );
}

function Heart({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) {
  return (
    <path
      className="sb-beat"
      d={`M${x} ${y + r}C${x - r * 1.7} ${y - r * 0.15} ${x - r * 0.95} ${y - r * 1.25} ${x} ${y - r * 0.4}C${x + r * 0.95} ${y - r * 1.25} ${x + r * 1.7} ${y - r * 0.15} ${x} ${y + r}Z`}
      fill={fill}
      stroke="oklch(0.30 0.13 352)"
      strokeWidth={r * 0.16}
    />
  );
}

function Gluttony({ w, h, peak, p }: DrawProps) {
  const u = w / 28;
  const cx = w / 2;
  const horns = h > 18 * u ? 5 * u : 0;
  const H = h - horns;
  // Rolls of fat, each with a mouth of its own once there is room for one.
  const n = Math.max(1, Math.round(H / (19 * u)));
  const t = H / n;
  const eyes = h > 18 * u;
  const dark = "oklch(0.21 0.06 35)";
  return (
    <>
      {horns > 0 &&
        [-1, 1].map((s) => (
          <path
            key={s}
            d={`M${cx + s * 4 * u} ${-H + 1.5 * u}C${cx + s * 8 * u} ${-H - 1 * u} ${cx + s * 10.5 * u} ${-H - 2 * u} ${cx + s * 10 * u} ${-h}C${cx + s * 14 * u} ${-H - 1.5 * u} ${cx + s * 12.5 * u} ${-H + 3 * u} ${cx + s * 9 * u} ${-H + 5 * u}Z`}
            fill="oklch(0.86 0.05 85)"
            stroke={dark}
            strokeWidth={0.7 * u}
          />
        ))}
      {Array.from({ length: n }, (_, k) => {
        // Drawn from the ground up; the bottom roll carries the most.
        const topRoll = k === n - 1;
        const inset = n === 1 ? 0.6 * u : (k / n) * 2.6 * u;
        const y = -k * t;
        const L = inset - 0.6 * u;
        const R = w - L;
        const sink = k === 0 ? 0 : 2.2 * u;
        const roll =
          `M${L + w * 0.12} ${y + sink}C${L - 0.6 * u} ${y - t * 0.02} ${L - 0.6 * u} ${y - t * 0.62} ${L + w * 0.07} ${y - t * 0.8}` +
          `C${L + w * 0.18} ${y - t * 1.03} ${w * 0.34} ${y - t} ${cx} ${y - t}C${w * 0.66} ${y - t} ${R - w * 0.18} ${y - t * 1.03} ${R - w * 0.07} ${y - t * 0.8}` +
          `C${R + 0.6 * u} ${y - t * 0.62} ${R + 0.6 * u} ${y - t * 0.02} ${R - w * 0.12} ${y + sink}Z`;
        const brow = topRoll && eyes ? 6.6 * u : t * 0.2;
        const gape = t - brow - t * (eyes ? 0.14 : 0.2);
        const top = y - t + brow;
        const mx = inset + w * (topRoll ? 0.1 : 0.14);
        const mw = w - 2 * mx;
        const teeth = topRoll ? 5 : 6;
        const tw = mw / teeth;
        const mouth =
          `M${mx} ${top + gape * 0.42}C${mx} ${top + gape * 0.06} ${mx + mw * 0.24} ${top} ${cx} ${top}C${mx + mw * 0.76} ${top} ${mx + mw} ${top + gape * 0.06} ${mx + mw} ${top + gape * 0.42}` +
          `C${mx + mw} ${top + gape * 0.86} ${mx + mw * 0.76} ${top + gape} ${cx} ${top + gape}C${mx + mw * 0.24} ${top + gape} ${mx} ${top + gape * 0.86} ${mx} ${top + gape * 0.42}Z`;
        return (
          <g key={k}>
            <path d={roll} fill={p("a")} />
            <path d={roll} fill={p("r")} stroke={dark} strokeWidth={0.8 * u} />
            {t > 5 * u && (
              <g className={k % 2 ? "sb-chomp sb-late" : "sb-chomp"}>
                <path d={mouth} fill="oklch(0.15 0.08 22)" stroke="oklch(0.44 0.17 25)" strokeWidth={1.1 * u} />
                {gape > 7 * u && <ellipse cx={cx} cy={top + gape * 0.8} rx={mw * 0.28} ry={gape * 0.17} fill="oklch(0.56 0.20 20)" />}
                <path
                  d={Array.from({ length: teeth }, (_, i) => {
                    // Teeth follow the lips: the corners sit nearer the middle.
                    const off = Math.abs(i - (teeth - 1) / 2) / teeth;
                    const a = top + off * gape * 0.42 + 0.3 * u;
                    const b = top + gape - off * gape * 0.5 - 0.3 * u;
                    const f = Math.min(gape * 0.4, (i % 2 ? 3.2 : 4.8) * u);
                    const x = mx + i * tw;
                    return `M${x + tw * 0.06} ${a}H${x + tw * 0.94}L${x + tw / 2} ${a + f}ZM${x + tw * 0.06} ${b}H${x + tw * 0.94}L${x + tw / 2} ${b - f * 0.75}Z`;
                  }).join("")}
                  fill="oklch(0.94 0.04 90)"
                  stroke="oklch(0.36 0.07 60)"
                  strokeWidth={0.4 * u}
                />
              </g>
            )}
            {topRoll && eyes && (
              <g className="sb-ember">
                {[-1, 1].map((s) => (
                  <path
                    key={s}
                    d={`M${cx + s * 1.8 * u} ${-H + 5.4 * u}Q${cx + s * 4.4 * u} ${-H + 5.8 * u} ${cx + s * 8 * u} ${-H + 2.2 * u}Q${cx + s * 3.6 * u} ${-H + 1.8 * u} ${cx + s * 1.8 * u} ${-H + 5.4 * u}Z`}
                    fill={peak ? "oklch(0.95 0.17 100)" : "oklch(0.80 0.16 78)"}
                    stroke={INK}
                    strokeWidth={0.6 * u}
                  />
                ))}
              </g>
            )}
            {/* Grease from this mouth onto the roll below */}
            {t > 9 * u && (
              <path
                className="sb-drip"
                d={`M${mx + mw * (k % 2 ? 0.8 : 0.2)} ${top + gape * 0.84}v${Math.min(6.5 * u, k === 0 ? t * 0.16 : t * 0.5)}`}
                stroke={p("b")}
                strokeWidth={1.9 * u}
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}
    </>
  );
}

function Sloth({ w, h, seed, peak, p }: DrawProps) {
  const u = w / 28;
  const wick = h > 14 * u ? Math.min(h * 0.26, 12 * u) : 0;
  const b = h - wick;
  const pool = Math.min(2.6 * u, h * 0.3);
  const lean = Math.min(3.4 * u, b * 0.1);
  const sag = Math.min(4 * u, b * 0.3);
  // The top slides to the right; the wax follows it down.
  const outline =
    `M${w * 0.13} 0C${w * 0.13} ${-b * 0.4} ${w * 0.08 + lean * 0.3} ${-b * 0.7} ${w * 0.08 + lean} ${-b + 1 * u}` +
    `C${w * 0.2 + lean} ${-b - 0.4 * u} ${w * 0.36 + lean} ${-b} ${w * 0.5 + lean} ${-b + sag * 0.6}` +
    `C${w * 0.66 + lean} ${-b + sag * 0.3} ${w * 0.8 + lean} ${-b + sag * 0.6} ${w * 0.88 + lean * 0.8} ${-b + sag * 1.2}` +
    `C${w * 0.92} ${-b * 0.6} ${w * 0.87} ${-b * 0.3} ${w * 0.87} 0Z`;
  const drips: [number, number, number][] = [
    [0.18, 0.02, 0.5],
    [0.72, 0.16, 0.72],
    [0.88, 0.2, 0.42],
    [0.36, 0.06, 0.24],
  ];
  const face = b > 25 * u;
  const fx = w * 0.5 + lean * 0.5;
  const fy = -b * 0.52;
  const smoke = wick > 5 * u;
  const wx = w * 0.5 + lean;
  const wy = -b + sag * 0.6;
  return (
    <>
      <path d={`M${-0.6 * u} 0Q${w * 0.04} ${-pool} ${w * 0.3} ${-pool}H${w * 0.72}Q${w * 0.98} ${-pool} ${w + 0.6 * u} 0Z`} fill={p("a")} />
      <g className="sb-breathe">
        <path d={outline} fill={p("a")} />
        <path d={outline} fill={p("r")} stroke="oklch(0.22 0.07 282)" strokeWidth={0.8 * u} />
        {b > 7 * u &&
          drips.map(([x, from, len], k) => {
            const px = w * x + lean * (1 - from) * 0.8;
            const y0 = -b * (1 - from) + 2.4 * u;
            const y1 = Math.min(-1.2 * u, y0 + b * len * (0.8 + ((seed + k) % 3) * 0.14));
            return <path key={k} d={`M${px} ${y0}C${px} ${(y0 + y1) / 2} ${w * x} ${(y0 + y1) / 2} ${w * x} ${y1}`} fill="none" stroke={p("b")} strokeWidth={(k % 2 ? 2.2 : 3) * u} strokeLinecap="round" />;
          })}
        {/* Fast asleep */}
        {face && (
          <g fill="none" stroke="oklch(0.17 0.06 282)" strokeWidth={1.2 * u} strokeLinecap="round">
            <path d={`M${fx - 7.4 * u} ${fy}q${2.6 * u} ${2.8 * u} ${5.2 * u} 0M${fx + 2.2 * u} ${fy + 0.6 * u}q${2.6 * u} ${2.8 * u} ${5.2 * u} 0`} />
            <ellipse cx={fx} cy={fy + 6.4 * u} rx={1.5 * u} ry={2 * u} fill="oklch(0.17 0.06 282)" stroke="none" />
          </g>
        )}
      </g>
      {/* Snuffed wick and what is left of the light */}
      {wick > 0 && <path d={`M${wx} ${wy}q${-0.5 * u} ${-1.8 * u} ${0.6 * u} ${-3.2 * u}`} stroke={INK} strokeWidth={1.3 * u} fill="none" strokeLinecap="round" />}
      {wick > 0 && <circle className="sb-ember" cx={wx + 0.6 * u} cy={wy - 3.2 * u} r={1.1 * u} fill="oklch(0.78 0.17 60)" />}
      {smoke && !peak && (
        <path
          className="sb-rise"
          d={`M${wx + 0.6 * u} ${wy - 4.6 * u}C${wx - 4 * u} ${wy - wick * 0.62} ${wx + 5 * u} ${wy - wick * 0.72} ${wx + 0.5 * u} ${-h}`}
          fill="none"
          stroke="oklch(0.86 0.04 290 / 0.75)"
          strokeWidth={1.2 * u}
          strokeLinecap="round"
        />
      )}
      {smoke && peak && (
        <g className="sb-rise" fill="none" stroke="oklch(0.93 0.05 292)" strokeLinejoin="round" strokeLinecap="round">
          <path d={zed(wx + 3 * u, -h + 6.4 * u, 3 * u)} strokeWidth={1 * u} />
          <path d={zed(wx + 6.6 * u, -h + 0.7 * u, 4.4 * u)} strokeWidth={1.2 * u} />
        </g>
      )}
    </>
  );
}

function zed(x: number, y: number, s: number): string {
  return `M${x} ${y}h${s}l${-s} ${s}h${s}`;
}

const DRAW: Record<SinName, (props: DrawProps) => ReactElement> = {
  wrath: Wrath,
  greed: Greed,
  envy: Envy,
  pride: Pride,
  lust: Lust,
  gluttony: Gluttony,
  sloth: Sloth,
};

interface SinBarProps extends Omit<DrawProps, "p"> {
  sin: SinName;
  /** Same id as the chart's SinBarDefs. */
  uid: string;
}

export default function SinBar({ sin, uid, w, h, seed, peak }: SinBarProps) {
  const Draw = DRAW[sin];
  return (
    <svg width={w} height={h} viewBox={`0 ${-h} ${w} ${h}`} aria-hidden className="block overflow-visible" data-sin-bar={sin}>
      <Draw w={w} h={h} seed={seed} peak={peak} p={(name) => `url(#${uid}${name})`} />
    </svg>
  );
}
