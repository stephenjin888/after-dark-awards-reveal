import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import Stage from "@/components/stage/Stage";
import { Flourish } from "@/components/stage/Ornaments";
import SpinWheel from "@/components/host/SpinWheel";
import WinnerOverlay from "@/components/host/WinnerOverlay";
import TieBanner from "@/components/host/TieBanner";
import TiePanel from "@/components/host/TiePanel";
import useReducedMotion from "@/hooks/useReducedMotion";
import { getWinner, hostOpenRound } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export default function AwardStage({
  award,
  index,
  total,
  session,
  onPrev,
  onNext,
  onGo,
  onLock,
  onRefresh,
  refreshing,
  background,
  backDecor,
  frontDecor,
}) {
  const reduced = useReducedMotion();
  const wheelRef = useRef(null);

  const [tieNames, setTieNames] = useState(() => (award.topTied?.length >= 2 ? award.topTied : []));
  const [tieResolved, setTieResolved] = useState(false);
  const [scope, setScope] = useState("tied");
  const [winnerIndex, setWinnerIndex] = useState(null);
  const [phase, setPhase] = useState("idle");
  const [overlay, setOverlay] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [round, setRound] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [tieError, setTieError] = useState("");

  useEffect(() => {
    setTieNames(award.topTied?.length >= 2 ? award.topTied : []);
    setTieResolved(false);
    setWinnerIndex(null);
    setOverlay(false);
    setPhase("idle");
    wheelRef.current?.reset();
  }, [award.topTied?.join("|"), award.nominees?.join("|")]);

  const tiedActive = tieNames.length >= 2;
  const wheelNames = useMemo(
    () => (tiedActive && scope === "tied" ? tieNames : award.nominees || []),
    [tiedActive, scope, tieNames, award.nominees]
  );
  const safeWinner = winnerIndex !== null && winnerIndex < wheelNames.length ? winnerIndex : null;

  const resetReveal = () => {
    setWinnerIndex(null);
    setOverlay(false);
    setPhase("idle");
    wheelRef.current?.reset();
  };

  const handleStageClick = async () => {
    if (panelOpen || overlay || opening) return;
    if (wheelNames.length === 0) return;

    if (wheelNames.length === 1) {
      setWinnerIndex(0);
      setRevealKey((k) => k + 1);
      setOverlay(true);
      return;
    }

    // Tied or nobody voted: nothing to land on until a tie-break round is closed.
    if (phase === "blocked") return;

    if (phase === "idle") {
      setWinnerIndex(null);
      setPhase("spinning");
      wheelRef.current?.start();
      return;
    }

    if (phase !== "spinning") return;

    // Ask the server for the leader while the wheel keeps turning.
    setPhase("stopping");
    let res = null;
    try {
      res = await getWinner({ data: { session, awardIndex: index, award: award.award } });
    } catch {
      res = null;
    }

    if (!res?.ok) {
      wheelRef.current?.abort();
      setPhase("idle");
      toast.error(
        res?.error === "unauthorized"
          ? "Host session expired. Lock and enter the PIN again."
          : res?.message || "Could not read the winner from the sheet."
      );
      return;
    }

    if (!res.leader) {
      wheelRef.current?.abort();
      setPhase("blocked");
      return;
    }

    const target = wheelNames.findIndex((name) => name === res.leader);
    if (target < 0) {
      wheelRef.current?.abort();
      setPhase("idle");
      toast.error(`${res.leader} is not on this wheel. Refresh from the sheet, then spin again.`);
      return;
    }

    wheelRef.current?.stopAt(target);
  };

  const handleStop = (winner) => {
    setWinnerIndex(winner);
    setPhase("idle");
    setRevealKey((k) => k + 1);
    setOverlay(true);
  };

  const handleSpinAgain = () => {
    setOverlay(false);
    setWinnerIndex(null);
    setPhase("idle");
    wheelRef.current?.reset();
    if (wheelNames.length < 2) return;
    setPhase("spinning");
    wheelRef.current?.start();
  };

  useEffect(() => {
    const onKey = (event) => {
      if (panelOpen || overlay) return;
      if (event.key === "ArrowLeft") onPrev();
      if (event.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen, overlay, onPrev, onNext]);

  const openTie = async (candidates) => {
    setOpening(true);
    setTieError("");
    const res = await hostOpenRound({ data: { session, award: award.award, candidates } });
    setOpening(false);
    if (res?.ok) {
      setRound(res.round);
      setPanelOpen(true);
    } else {
      setTieError(
        res?.error === "unauthorized"
          ? "Host session expired. Lock and enter the PIN again."
          : "Could not open the vote."
      );
    }
  };

  // A tie-break round closed with one leader: the banner goes away and the host
  // can spin, which lands on that leader (decided on the server).
  const resolveTie = () => {
    setPanelOpen(false);
    setRound(null);
    setTieResolved(true);
    setWinnerIndex(null);
    setOverlay(false);
    setPhase("idle");
    wheelRef.current?.reset();
  };

  const toggleScope = () => {
    setScope((current) => (current === "tied" ? "all" : "tied"));
    resetReveal();
  };

  const titleSize =
    award.award.length > 46 ? 38 : award.award.length > 34 ? 46 : award.award.length > 26 ? 56 : 64;
  const winnerName = safeWinner !== null ? wheelNames[safeWinner] : "";

  return (
    <Stage
      background={background}
      backDecor={backDecor}
      frontDecor={frontDecor}
      overlay={
        <>
          {panelOpen && round ? (
            <TiePanel
              round={round}
              session={session}
              onResolved={resolveTie}
              onRevote={(names) => openTie(names)}
              onCancel={() => {
                setPanelOpen(false);
                setRound(null);
              }}
            />
          ) : null}
          {overlay && winnerName ? (
            <WinnerOverlay
              name={winnerName}
              pair={Boolean(award.pair)}
              revealKey={revealKey}
              onSpinAgain={handleSpinAgain}
              onDismiss={() => setOverlay(false)}
            />
          ) : null}
        </>
      }
    >
      <div className="relative flex h-full w-full flex-col items-center px-14 pb-3 pt-6">
        <button
          type="button"
          aria-label="Spin the wheel"
          onClick={handleStageClick}
          className="absolute inset-0 z-0 cursor-pointer focus:outline-none"
        />

        <div className="absolute left-9 top-6 z-20 font-accent text-[15px] uppercase tracking-[0.44em] text-[#A8832F]">
          Award {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </div>

        <div className="absolute right-9 top-4 z-20 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-sm border border-[#C9A24B] bg-white px-3.5 py-1.5 font-display text-[13px] tracking-[0.12em] text-[#111111] transition-colors hover:border-[#B31B1B] hover:text-[#B31B1B] disabled:opacity-40"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} strokeWidth={1.5} />
            {refreshing ? "REFRESHING" : "REFRESH FROM SHEET"}
          </button>
          <button
            type="button"
            onClick={onLock}
            className="flex items-center gap-2 rounded-sm border border-[#C9A24B] bg-white px-3.5 py-1.5 font-display text-[13px] tracking-[0.12em] text-[#111111] transition-colors hover:border-[#B31B1B] hover:text-[#B31B1B]"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            BACK TO PIN
          </button>
        </div>

        <header className="pointer-events-none z-10 flex flex-col items-center text-center">
          <p className="font-accent text-[15px] uppercase tracking-[0.62em] text-[#A8832F]">
            After Dark · Masquerade Ball
          </p>
          <h1
            className="mt-1 max-w-[1500px] font-display font-bold leading-[1.02] cornell-text"
            style={{ fontSize: titleSize }}
          >
            {award.award}
          </h1>
          <Flourish className="mt-1 w-[460px] text-[#C9A24B]" />
        </header>

        {tiedActive && !tieResolved ? (
          <TieBanner
            tied={tieNames}
            busy={opening}
            error={tieError}
            onOpen={() => openTie(tieNames)}
          />
        ) : null}

        <div className="pointer-events-none relative z-10 flex w-full flex-1 items-center justify-center">
          <div className="h-[780px] w-[780px]">
            <SpinWheel
              ref={wheelRef}
              names={wheelNames}
              pair={Boolean(award.pair)}
              winnerIndex={safeWinner}
              onStop={handleStop}
              reduced={reduced}
            />
          </div>
        </div>

        <footer className="relative z-20 flex w-full items-center justify-between">
          <div className="w-[340px]">
            {wheelNames.length > 1 ? (
              <p
                className={cn(
                  "font-display text-[24px] tracking-[0.22em] text-[#B31B1B]",
                  phase === "spinning" && "animate-pulse-glow"
                )}
              >
                {phase === "spinning"
                  ? "CLICK TO STOP"
                  : phase === "stopping"
                    ? "STOPPING…"
                    : phase === "blocked"
                      ? tiedActive
                        ? "TIE · OPEN A TIE-BREAK"
                        : "NO VOTES YET"
                      : "CLICK TO SPIN"}
              </p>
            ) : wheelNames.length === 1 ? (
              <button
                type="button"
                onClick={handleStageClick}
                className="rounded-sm border border-[#B31B1B] bg-[#B31B1B] px-8 py-2.5 font-display text-[18px] tracking-[0.22em] text-white transition-transform hover:scale-[1.03]"
              >
                REVEAL
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1">
            {Array.from({ length: total }).map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to award ${i + 1}`}
                onClick={() => onGo(i)}
                className="group flex h-8 w-8 items-center justify-center"
              >
                <span
                  className={cn(
                    "block rotate-45 border transition-all duration-300",
                    i === index
                      ? "h-[11px] w-[11px] border-[#C9A24B] bg-[#B31B1B]"
                      : "h-[7px] w-[7px] border-[#A8832F]/60 group-hover:border-[#B31B1B]"
                  )}
                />
              </button>
            ))}
          </div>

          <div className="flex w-[340px] justify-end">
            {tiedActive ? (
              <button
                type="button"
                onClick={toggleScope}
                className="rounded-sm border border-[#C9A24B] bg-white px-4 py-2 font-display text-[15px] tracking-[0.12em] text-[#111111] transition-colors hover:border-[#B31B1B] hover:text-[#B31B1B]"
              >
                {scope === "tied" ? "SHOW ALL NOMINEES" : "ONLY TIED NOMINEES"}
              </button>
            ) : null}
          </div>
        </footer>

        <button
          type="button"
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous award"
          className="absolute left-1 top-1/2 z-20 flex h-[180px] w-[86px] -translate-y-1/2 items-center justify-center text-[#A8832F]/70 transition-colors hover:text-[#B31B1B] disabled:opacity-20"
        >
          <ChevronLeft className="h-16 w-16" strokeWidth={1} />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          aria-label="Next award"
          className="absolute right-1 top-1/2 z-20 flex h-[180px] w-[86px] -translate-y-1/2 items-center justify-center text-[#A8832F]/70 transition-colors hover:text-[#B31B1B] disabled:opacity-20"
        >
          <ChevronRight className="h-16 w-16" strokeWidth={1} />
        </button>
      </div>
    </Stage>
  );
}