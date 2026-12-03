import { useEffect, useRef, useState } from "react";
import { Delete } from "lucide-react";
import { CornerFiligree, DiamondRule, Flourish, VineOrnament } from "@/components/stage/Ornaments";
import { cn } from "@/lib/utils";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];

export default function PinGate({
  onSubmit,
  busy = false,
  error = "",
  errorNonce = 0,
  locked = false,
  onUnlock,
}) {
  const [pin, setPin] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const [showError, setShowError] = useState(true);
  const pinRef = useRef("");
  const pressRef = useRef(() => {});

  const writePin = (value) => {
    pinRef.current = value;
    setPin(value);
  };

  useEffect(() => {
    if (errorNonce > 0) {
      pinRef.current = "";
      setPin("");
      setShowError(true);
      setShakeKey((k) => k + 1);
    }
  }, [errorNonce]);

  useEffect(() => {
    if (!locked) return undefined;
    const id = setTimeout(() => onUnlock?.(), 60000);
    return () => clearTimeout(id);
  }, [locked, onUnlock]);

  const press = (key) => {
    if (busy || locked) return;
    setShowError(false);
    const current = pinRef.current;
    if (key === "clear") {
      writePin("");
      return;
    }
    if (key === "back") {
      writePin(current.slice(0, -1));
      return;
    }
    if (current.length >= 6) return;
    const next = current + key;
    writePin(next);
    if (next.length === 6) onSubmit(next);
  };

  pressRef.current = press;

  useEffect(() => {
    const onKey = (event) => {
      if (/^[0-9]$/.test(event.key)) pressRef.current(event.key);
      else if (event.key === "Backspace") pressRef.current("back");
      else if (event.key === "Escape") pressRef.current("clear");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="parchment relative flex h-screen w-screen items-center justify-center overflow-hidden px-5">
      <div className="absolute inset-5 border border-[#B31B1B]/25" />
      <div className="absolute inset-8 border border-[#C9A24B]/45" />

      <VineOrnament className="pointer-events-none absolute -left-32 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.22]" />
      <VineOrnament flip className="pointer-events-none absolute -right-32 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.22]" />
      <CornerFiligree className="pointer-events-none absolute left-6 top-6 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute right-6 top-6 rotate-90 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute bottom-6 right-6 rotate-180 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute bottom-6 left-6 -rotate-90 text-[#C9A24B]" />

      <div className="relative z-10 flex w-full max-w-[560px] flex-col items-center text-center">
        <p className="font-accent text-[clamp(0.65rem,1.6vw,0.85rem)] uppercase tracking-[0.55em] text-[#A8832F]">
          Cornell Johnson · Winter Formal
        </p>

        <h1 className="mt-5 font-display text-[clamp(1.9rem,5.2vw,3.1rem)] font-bold leading-[1.05] tracking-[0.06em] text-[#111111]">
          After Dark
        </h1>
        <p className="mt-1 font-display text-[clamp(0.95rem,2.6vw,1.5rem)] tracking-[0.34em] text-[#B31B1B]">
          MASQUERADE BALL
        </p>

        <Flourish className="mt-5 max-w-[380px] text-[#C9A24B]" />

        <p className="mt-5 font-accent text-[clamp(0.9rem,2vw,1.1rem)] italic text-[#111111]/65">
          Saturday, December 5 · Memorial Room, Willard Straight Hall
        </p>

        <div className="mt-8 w-full">
          <p className="font-accent text-[clamp(0.6rem,1.4vw,0.72rem)] uppercase tracking-[0.42em] text-[#111111]/50">
            Host access · enter PIN
          </p>

          <div
            key={shakeKey}
            className={cn(
              "mx-auto mt-4 flex items-center justify-center gap-[clamp(0.5rem,1.6vw,0.9rem)]",
              shakeKey > 0 && error && "animate-shake"
            )}
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "flex h-[clamp(3rem,7vw,4.2rem)] w-[clamp(2.3rem,5.2vw,3.2rem)] items-center justify-center rounded-sm border bg-white transition-all duration-200",
                  i < pin.length
                    ? "border-[#C9A24B] shadow-[0_6px_18px_rgba(179,27,27,0.16)]"
                    : "border-[#C9A24B]/55"
                )}
              >
                {i < pin.length ? (
                  <span className="block h-2.5 w-2.5 rotate-45 bg-[#B31B1B]" />
                ) : (
                  <span className="block h-px w-5 bg-[#C9A24B]/60" />
                )}
              </span>
            ))}
          </div>

          <div className="mt-3 flex h-6 items-center justify-center">
            {locked ? (
              <p className="font-accent text-sm text-[#A8832F]">Too many attempts. Wait a minute, then try again.</p>
            ) : error && showError ? (
              <p className="font-accent text-sm text-[#B31B1B]">{error}</p>
            ) : busy ? (
              <p className="font-accent text-sm tracking-[0.3em] text-[#A8832F]">VERIFYING…</p>
            ) : null}
          </div>

          <div className="mx-auto mt-2 grid w-[clamp(15rem,42vw,19rem)] grid-cols-3 gap-[clamp(0.4rem,1.2vw,0.7rem)]">
            {KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => press(key)}
                disabled={busy || locked}
                className={cn(
                  "flex h-[clamp(2.9rem,6.4vw,3.6rem)] items-center justify-center rounded-sm border font-display text-[clamp(1rem,2.2vw,1.35rem)] transition-all duration-150",
                  "border-[#C9A24B] bg-white text-[#111111]",
                  "hover:border-[#B31B1B] hover:text-[#B31B1B]",
                  "active:border-[#B31B1B] active:bg-[#B31B1B] active:text-white active:scale-[0.96]",
                  "disabled:opacity-40",
                  (key === "clear" || key === "back") && "text-[#A8832F]"
                )}
              >
                {key === "back" ? (
                  <Delete className="h-[1.1em] w-[1.1em]" strokeWidth={1.4} />
                ) : key === "clear" ? (
                  <span className="font-accent text-[0.6em] uppercase tracking-[0.2em]">Clear</span>
                ) : (
                  key
                )}
              </button>
            ))}
          </div>
        </div>

        <DiamondRule className="mt-7" />
        <p className="mt-4 font-accent text-[0.68rem] uppercase tracking-[0.32em] text-[#111111]/35">
          Awards Reveal · Stage Console
        </p>
      </div>
    </div>
  );
}