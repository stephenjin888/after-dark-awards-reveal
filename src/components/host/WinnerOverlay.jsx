import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Flourish } from "@/components/stage/Ornaments";
import useReducedMotion from "@/hooks/useReducedMotion";

const COLORS = ["#C9A24B", "#E4C97F", "#F3E8D2", "#7A1230"];

export default function WinnerOverlay({ name, onSpinAgain, onDismiss, revealKey = 0 }) {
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
            colors: ["#F3E8D2", "#E4C97F"],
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

  const size = Math.max(64, Math.min(184, 1520 / Math.max(9, name.length) / 0.6));

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center animate-fade-in"
      style={{
        background:
          "radial-gradient(58% 52% at 50% 46%, rgba(122,18,48,0.42) 0%, rgba(9,6,14,0.93) 58%, rgba(5,4,10,0.97) 100%)",
      }}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-pulse-glow absolute left-1/2 top-1/2 h-[900px] w-[1400px] -translate-x-1/2 -translate-y-1/2"
          style={{
            background:
              "radial-gradient(50% 50% at 50% 50%, rgba(201,162,75,0.16) 0%, transparent 70%)",
          }}
        />
      </div>

      <p className="relative font-accent text-[26px] uppercase tracking-[0.85em] text-[#C9A24B]/85">
        Winner
      </p>
      <Flourish className="relative mt-3 w-[420px] text-[#C9A24B]/70" />

      <h2
        key={revealKey}
        className="animate-reveal-name relative mt-8 max-w-[1640px] px-12 text-center font-display font-bold leading-[1.02] gold-text gold-glow"
        style={{ fontSize: size }}
      >
        {name}
      </h2>

      <Flourish className="relative mt-10 w-[520px] text-[#C9A24B]/60" />

      <div className="relative mt-14 flex items-center gap-6">
        <button
          type="button"
          onClick={onSpinAgain}
          className="rounded-sm border border-[#C9A24B]/70 bg-[#C9A24B] px-10 py-4 font-display text-[22px] tracking-[0.18em] text-[#14101C] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
        >
          SPIN AGAIN
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-sm border border-[#C9A24B]/40 px-10 py-4 font-display text-[22px] tracking-[0.18em] text-[#F3E8D2]/80 transition-colors duration-200 hover:border-[#C9A24B]/80 hover:text-[#F3E8D2]"
        >
          DISMISS
        </button>
      </div>
    </div>
  );
}