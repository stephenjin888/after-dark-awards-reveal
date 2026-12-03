import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { splitPair } from "@/lib/pair";

const SIZE = 780;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 362;
const HUB = 54;

const PALETTE = [
  { fill: "#B31B1B", text: "#FFFFFF" }, // Cornell red
  { fill: "#C9A24B", text: "#111111" }, // gold
  { fill: "#111111", text: "#FFFFFF" }, // black
  { fill: "#FFFFFF", text: "#111111" }, // white
];

const MAX_VEL = 900; // deg / s
const ACCEL = 1500; // deg / s^2

function polar(angleDeg, radius) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CX + Math.sin(rad) * radius, y: CY - Math.cos(rad) * radius };
}

function wedgePath(a0, a1, radius) {
  const start = polar(a0, radius);
  const end = polar(a1, radius);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${CX} ${CY} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

const SpinWheel = forwardRef(function SpinWheel(
  { names = [], pair = false, winnerIndex = null, onStop, reduced = false },
  ref
) {
  const groupRef = useRef(null);
  const namesRef = useRef(names);
  const stopRef = useRef(onStop);
  const reducedRef = useRef(reduced);

  namesRef.current = names;
  stopRef.current = onStop;
  reducedRef.current = reduced;

  const stateRef = useRef({
    angle: 0,
    vel: 0,
    mode: "idle",
    from: 0,
    target: 0,
    t0: 0,
    dur: 0,
    last: 0,
    winner: -1,
    raf: 0,
  });

  const paint = () => {
    const node = groupRef.current;
    if (node) node.setAttribute("transform", `rotate(${stateRef.current.angle} ${CX} ${CY})`);
  };

  const loop = (now) => {
    const s = stateRef.current;
    const dt = Math.min(0.05, Math.max(0, (now - (s.last || now)) / 1000));
    s.last = now;

    if (s.mode === "accel") {
      s.vel = Math.min(MAX_VEL, s.vel + ACCEL * dt);
      s.angle += s.vel * dt;
    } else if (s.mode === "decel") {
      const progress = Math.min(1, (now - s.t0) / s.dur);
      const eased = 1 - Math.pow(1 - progress, 4);
      s.angle = s.from + (s.target - s.from) * eased;
      if (progress >= 1) {
        s.mode = "idle";
        s.angle = s.target;
        s.vel = 0;
        paint();
        if (s.winner >= 0 && stopRef.current) stopRef.current(s.winner);
        return;
      }
    } else {
      return;
    }

    paint();
    s.raf = requestAnimationFrame(loop);
  };

  useImperativeHandle(ref, () => ({
    start() {
      const s = stateRef.current;
      if (s.mode !== "idle" || namesRef.current.length < 2) return;
      s.mode = "accel";
      s.vel = Math.max(s.vel, 80);
      s.last = performance.now();
      cancelAnimationFrame(s.raf);
      s.raf = requestAnimationFrame(loop);
    },
    // Deterministic: the wheel lands exactly on the wedge the server named.
    stopAt(index) {
      const s = stateRef.current;
      const total = namesRef.current.length;
      if (s.mode !== "accel" || total < 2) return;

      const winner = Math.max(0, Math.min(total - 1, Math.floor(index)));
      const seg = 360 / total;
      const center = winner * seg + seg / 2;

      const targetMod = ((-center % 360) + 360) % 360;
      const currentMod = ((s.angle % 360) + 360) % 360;
      let delta = targetMod - currentMod;
      if (delta < 0) delta += 360;

      const turns = 4;
      s.from = s.angle;
      s.target = s.angle + turns * 360 + delta;
      s.dur = reducedRef.current ? 900 : 3400;
      s.t0 = performance.now();
      s.winner = winner;
      s.mode = "decel";
    },
    // Nothing to land on (tie, no votes, bad answer): coast to a stop, no reveal.
    abort() {
      const s = stateRef.current;
      if (s.mode !== "accel") return;
      s.from = s.angle;
      s.target = s.angle + 320;
      s.dur = reducedRef.current ? 600 : 1500;
      s.t0 = performance.now();
      s.winner = -1;
      s.mode = "decel";
    },
    reset() {
      const s = stateRef.current;
      cancelAnimationFrame(s.raf);
      s.mode = "idle";
      s.vel = 0;
      paint();
    },
  }));

  useEffect(() => {
    const s = stateRef.current;
    if (s.mode === "idle") {
      s.angle = 0;
      s.vel = 0;
      paint();
    }
  }, [names.join("|")]);

  useEffect(() => {
    paint();
    return () => cancelAnimationFrame(stateRef.current.raf);
  }, []);

  const total = names.length;
  const singlePair = total === 1 && pair ? splitPair(names[0]) : null;

  if (total === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex h-[520px] w-[520px] items-center justify-center rounded-full border border-[#C9A24B]/60 bg-white/70">
          <p className="max-w-[320px] text-center font-accent text-[30px] italic leading-snug text-[#111111]/55">
            No nominations yet
          </p>
        </div>
      </div>
    );
  }

  if (total === 1) {
    return (
      <div className="relative h-full w-full">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full">
          <circle cx={CX} cy={CY} r={R + 12} fill="#111111" opacity="0.08" />
          <circle cx={CX} cy={CY} r={R} fill="#B31B1B" stroke="#C9A24B" strokeWidth="3" />
          <circle cx={CX} cy={CY} r={R - 16} fill="none" stroke="#C9A24B" strokeWidth="1" opacity="0.7" />
          <text
            x={CX}
            y={CY - 10}
            textAnchor="middle"
            fill="#FFFFFF"
            style={{ fontFamily: "var(--font-display)", fontSize: 42, letterSpacing: "0.04em" }}
          >
            {singlePair ? (
              <>
                <tspan x={CX} y={CY - 22} style={{ fontSize: 36 }}>
                  {singlePair.first}
                </tspan>
                <tspan x={CX} y={CY + 26} style={{ fontSize: 36 }}>
                  {singlePair.second}
                </tspan>
              </>
            ) : names[0].length > 24 ? (
              `${names[0].slice(0, 23)}…`
            ) : (
              names[0]
            )}
          </text>
          {singlePair ? null : (
            <circle cx={CX} cy={CY + 66} r={HUB} fill="#C9A24B" opacity="0.35" />
          )}
        </svg>
      </div>
    );
  }

  const seg = 360 / total;
  const INNER = HUB + 26;
  const OUTER = R - 20;
  const RADIAL = OUTER - INNER;
  const maxChars = Math.max(6, Math.floor((RADIAL * 0.94) / (9 * 0.53)));

  // One wedge per nominee. A pair breaks at " & " onto two lines so both stay legible.
  const wedgeLines = (name) => {
    const split = pair ? splitPair(name) : null;
    const raw = split ? [split.first, split.second] : [name];
    return raw.map((line) => (line.length > maxChars ? `${line.slice(0, maxChars - 1)}…` : line));
  };

  // Auto-shrink: fit the text radially, and keep the block inside the wedge's
  // arc even at its innermost point so it never reaches a neighbouring wedge.
  const fitSize = (lines) => {
    const widest = Math.max(...lines.map((line) => line.length), 1);
    const twoLines = lines.length > 1;
    const height = lines.length * 1.08;
    let size = Math.min(30, (RADIAL * 0.94) / (widest * 0.53));
    for (let pass = 0; pass < 2; pass += 1) {
      const width = widest * 0.53 * size;
      const inner = twoLines
        ? Math.max(INNER, (INNER + OUTER) / 2 - width / 2)
        : Math.max(INNER, OUTER - width);
      const arc = (2 * Math.PI * inner * seg) / 360;
      size = Math.min(size, (arc * 0.82) / height);
    }
    return Math.max(9, size);
  };

  // Alternate red / gold / black / white, and make sure the last wedge never
  // matches the first one it touches.
  const wedgePalette = (i) => {
    let index = i % PALETTE.length;
    if (i === total - 1 && index === 0) index = 1;
    return PALETTE[index];
  };

  return (
    <div className="relative h-full w-full">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full">
        <defs>
          <radialGradient id="ad-hub" cx="38%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#F2E2B4" />
            <stop offset="52%" stopColor="#C9A24B" />
            <stop offset="100%" stopColor="#A8832F" />
          </radialGradient>
          <filter id="ad-wheel-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id="ad-wheel-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Soft shadow on the parchment */}
        <circle cx={CX} cy={CY + 10} r={R + 8} fill="#7A5E2A" opacity="0.22" filter="url(#ad-wheel-shadow)" />
        <circle cx={CX} cy={CY} r={R + 14} fill="none" stroke="#C9A24B" strokeWidth="1.5" opacity="0.7" />

        <g ref={groupRef}>
          {names.map((name, i) => {
            const a0 = i * seg;
            const a1 = a0 + seg;
            const palette = wedgePalette(i);
            const mid = a0 + seg / 2;
            const flip = mid > 180;
            const lines = wedgeLines(name);
            const twoLines = lines.length > 1;
            const fontSize = fitSize(lines);
            const anchor = twoLines ? "middle" : flip ? "start" : "end";
            const rotation = flip ? mid + 90 : mid - 90;
            const point = polar(mid, twoLines ? (INNER + OUTER) / 2 : OUTER);
            const isWinner = winnerIndex === i;

            return (
              <g key={`${name}-${i}`}>
                <path
                  d={wedgePath(a0, a1, R)}
                  fill={palette.fill}
                  stroke={isWinner ? "#C9A24B" : "#111111"}
                  strokeWidth={isWinner ? 4 : 1}
                  strokeOpacity={isWinner ? 1 : 0.22}
                  opacity={winnerIndex !== null && !isWinner ? 0.5 : 1}
                  filter={isWinner ? "url(#ad-wheel-glow)" : undefined}
                />
                <text
                  x={point.x}
                  y={point.y}
                  transform={`rotate(${rotation} ${point.x} ${point.y})`}
                  textAnchor={anchor}
                  dominantBaseline="middle"
                  fill={palette.text}
                  opacity={winnerIndex !== null && !isWinner ? 0.7 : 1}
                  style={{
                    fontFamily: "var(--font-body)",
                    fontWeight: 500,
                    fontSize,
                    letterSpacing: "0.01em",
                  }}
                >
                  {twoLines ? (
                    <>
                      <tspan x={point.x} y={point.y - fontSize * 0.56}>
                        {lines[0]}
                      </tspan>
                      <tspan x={point.x} y={point.y + fontSize * 0.56}>
                        {lines[1]}
                      </tspan>
                    </>
                  ) : (
                    lines[0]
                  )}
                </text>
              </g>
            );
          })}
        </g>

        <circle cx={CX} cy={CY} r={R} fill="none" stroke="#C9A24B" strokeWidth="3" />
        <circle cx={CX} cy={CY} r={R - 10} fill="none" stroke="#111111" strokeWidth="0.8" opacity="0.28" />

        {/* Gold hub with the Cornell-red ornament at its centre */}
        <circle cx={CX} cy={CY} r={HUB} fill="url(#ad-hub)" stroke="#A8832F" strokeWidth="2" />
        <circle cx={CX} cy={CY} r={HUB - 15} fill="#FFFFFF" stroke="#C9A24B" strokeWidth="1" opacity="0.9" />
        <path
          d={`M ${CX} ${CY - 17} L ${CX + 12} ${CY} L ${CX} ${CY + 17} L ${CX - 12} ${CY} Z`}
          fill="#B31B1B"
        />

        <g filter="url(#ad-wheel-glow)">
          <path
            d={`M ${CX - 22} ${CY - R - 24} L ${CX + 22} ${CY - R - 24} L ${CX} ${CY - R + 16} Z`}
            fill="#C9A24B"
            stroke="#111111"
            strokeWidth="2"
          />
        </g>
      </svg>
    </div>
  );
});

export default SpinWheel;