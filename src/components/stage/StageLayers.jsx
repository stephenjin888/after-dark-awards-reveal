import { CornerFiligree, VineOrnament } from "@/components/stage/Ornaments";
import { cn } from "@/lib/utils";

/**
 * Stage layer system (puppet-theater style).
 * Order: background -> back decoration -> main content -> front decoration -> overlay.
 * The back/front decoration layers are empty slots, ready for curtain or character art.
 * The parchment surface, corner scrollwork and side vines live in the background layer.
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
          {/* Parchment wash: warm beige centre, deeper tan at the edges */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(118% 96% at 50% 6%, #f8f0dc 0%, #efe3c8 44%, #e6d6b4 100%)",
            }}
          />

          {/* Faint vines along the sides */}
          <VineOrnament className="absolute -left-24 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.20]" />
          <VineOrnament flip className="absolute -right-24 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.20]" />
          <VineOrnament className="absolute -left-40 top-0 h-full w-[620px] text-[#B31B1B] opacity-[0.07]" />
          <VineOrnament flip className="absolute -right-40 top-0 h-full w-[620px] text-[#B31B1B] opacity-[0.07]" />

          {/* Thin Cornell-red frame with a gold rule inside it */}
          <div className="absolute inset-5 border border-[#B31B1B]/30" />
          <div className="absolute inset-8 border border-[#C9A24B]/45" />

          {/* Ornate scroll corners */}
          <CornerFiligree className="absolute left-6 top-6 h-40 w-40 text-[#C9A24B]" />
          <CornerFiligree className="absolute right-6 top-6 h-40 w-40 rotate-90 text-[#C9A24B]" />
          <CornerFiligree className="absolute bottom-6 right-6 h-40 w-40 rotate-180 text-[#C9A24B]" />
          <CornerFiligree className="absolute bottom-6 left-6 h-40 w-40 -rotate-90 text-[#C9A24B]" />

          {/* Soft edge shading so the stage reads as paper */}
          <div
            className="absolute inset-0"
            style={{ boxShadow: "inset 0 0 240px 80px rgba(120, 94, 42, 0.16)" }}
          />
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