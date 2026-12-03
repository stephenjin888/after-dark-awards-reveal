import { VineOrnament } from "@/components/stage/Ornaments";
import { cn } from "@/lib/utils";

/**
 * Stage layer system (puppet-theater style).
 * Order: background -> back decoration -> main content -> front decoration -> overlay.
 * The back/front decoration layers are empty slots, ready for curtain or character art.
 */

export function StageBackground({ src, className }) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      {src ? (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url("${src}")` }}
        />
      ) : (
        <>
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 95% at 50% 4%, #271D38 0%, #191226 42%, #0A0710 100%)",
            }}
          />
          <VineOrnament className="absolute -left-28 top-0 h-full w-[820px] text-[#C9A24B] opacity-[0.08]" />
          <VineOrnament flip className="absolute -right-28 top-0 h-full w-[820px] text-[#C9A24B] opacity-[0.08]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(58% 54% at 50% 54%, rgba(122,18,48,0.12) 0%, transparent 64%)",
            }}
          />
          <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 260px 90px rgba(0,0,0,0.75)" }} />
        </>
      )}
    </div>
  );
}

export function StageBackDecor({ children }) {
  return <div className="absolute inset-0 z-0">{children}</div>;
}

export function StageFrontDecor({ children }) {
  return <div className="pointer-events-none absolute inset-0 z-30">{children}</div>;
}

export function StageOverlay({ children }) {
  return <div className="pointer-events-none absolute inset-0 z-40">{children}</div>;
}