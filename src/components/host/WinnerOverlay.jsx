import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Flourish } from "@/components/stage/Ornaments";
import useReducedMotion from "@/hooks/useReducedMotion";
import { splitPair } from "@/lib/pair";

const COLORS = ["#B31B1B", "#C9A24B", "#111111", "#FFFFFF"];

export default function WinnerOverlay({ name, pair = false, onSpinAgain, onDismiss, revealKey = 0 }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return undefined;
    const timers = [];

    confetti({
      particleCount: 170,
      spread: 105,
      startVelocity: 48,
      origin: { x: 0.5, y: 0.58 },
      colors: COLORS,
      scalar: 1.05,
      ticks: 280,
    });
    timers.push(
      setTimeout(
        () =>
          confetti({
            particleCount: 80,
            spread: 70,
            startVelocity: 36,
            angle: 58,
            origin: { x: 0.14, y: 0.72 },
            colors: COLORS,
          }),
        180
      )
    );
    timers.push(
      setTimeout(
        () =>
          confetti({
            particleCount: 80,
            spread: 70,
            startVelocity: 36,
            angle: 122,
            origin: { x: 0.86, y: 0.72 },
            colors: COLORS,
          }),
        300
      )
    );
    timers.push(
      setTimeout(
        () =>
          confetti({
            particleCount: 44,
            spread: 130,
            startVelocity: 26,
            scalar: 1.5,
            shapes: ["star"],
            colors: ["#C9A24B", "#B31B1B", "#111111"],
            origin: { x: 0.5, y: 0.42 },
          }),
        560
      )
    );

    return () => {
      timers.forEach(clearTimeout);
      confetti.reset();
    };
  }, [reduced, revealKey]);

  const lines = pair ? splitPair(name) : null;
  const longest = lines ? Math.max(lines.first.length, lines.second.length) : name.length;
  const size = Math.max(56, Math.min(lines ? 148 : 184, 1520 / Math.max(9, longest) / 0.6));

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center animate-fade-in"
      style={{
        background:
          "radial-gradient(62% 56% at 50% 46%, rgba(255, 253, 247, 0.97) 0%, rgba(243, 232, 210, 0.97) 52%, rgba(230, 214, 180, 0.98) 100%)",
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-pulse-glow absolute left-1/2 top-1/2 h-[900px] w-[1400px] -translate-x-1/2 -translate-y-1/2"
          style={{
            background:
              "radial-gradient(50% 50% at 50% 50%, rgba(201,162,75,0.28) 0%, transparent 70%)",
          }}
        />
      </div>

      <p className="relative font-accent text-[26px] uppercase tracking-[0.85em] text-[#A8832F]">
        {lines ? "Winners" : "Winner"}
      </p>
      <Flourish className="relative mt-3 w-[420px] text-[#C9A24B]" />

      <h2
        key={revealKey}
        className="animate-reveal-name winner-name relative mt-8 max-w-[1640px] px-12 text-center font-display font-bold leading-[1.02]"
        style={{ fontSize: size }}
      >
        {lines ? (
          <>
            <span className="block">{lines.first}</span>
            <span className="block">{lines.second}</span>
          </>
        ) : (
          name
        )}
      </h2>

      <Flourish className="relative mt-10 w-[520px] text-[#B31B1B]/45" />

      <div className="relative mt-14 flex items-center gap-6">
        <button
          type="button"
          onClick={onSpinAgain}
          className="rounded-sm border border-[#B31B1B] bg-[#B31B1B] px-10 py-4 font-display text-[22px] tracking-[0.18em] text-white transition-transform duration-200 hover:scale-[1.03] hover:bg-[#9E1717] active:scale-[0.98]"
        >
          SPIN AGAIN
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-sm border border-[#C9A24B] bg-white px-10 py-4 font-display text-[22px] tracking-[0.18em] text-[#111111] transition-colors duration-200 hover:border-[#B31B1B] hover:text-[#B31B1B]"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}