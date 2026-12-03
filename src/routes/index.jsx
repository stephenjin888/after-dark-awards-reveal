import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";
import PinGate from "@/components/host/PinGate";
import AwardStage from "@/components/host/AwardStage";
import { DiamondRule, Flourish, VineOrnament } from "@/components/stage/Ornaments";
import { getAwards } from "@/lib/server-fns";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Awards Reveal · After Dark Masquerade Ball" },
      { name: "description", content: "Host console for the After Dark Masquerade Ball awards reveal." },
    ],
  }),
  component: HostPage,
});

const SESSION_KEY = "ad.reveal.session";

function Shell({ children }) {
  return (
    <div className="parchment relative flex h-screen w-screen items-center justify-center overflow-hidden px-8">
      <div className="pointer-events-none absolute inset-5 border border-[#B31B1B]/25" />
      <div className="pointer-events-none absolute inset-8 border border-[#C9A24B]/45" />
      <VineOrnament className="pointer-events-none absolute -left-32 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.22]" />
      <VineOrnament flip className="pointer-events-none absolute -right-32 top-0 h-full w-[760px] text-[#C9A24B] opacity-[0.22]" />
      <div className="relative z-10 flex max-w-[720px] flex-col items-center text-center">{children}</div>
    </div>
  );
}

function HostPage() {
  const [session, setSession] = useState(null);
  const [awards, setAwards] = useState(null);
  const [booting, setBooting] = useState(true);
  const [index, setIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [feedIssue, setFeedIssue] = useState(null);
  const [gate, setGate] = useState({ busy: false, error: "", nonce: 0, locked: false });

  useEffect(() => {
    let alive = true;
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) {
      setBooting(false);
      return () => {
        alive = false;
      };
    }
    getAwards({ data: { session: stored } })
      .then((res) => {
        if (!alive) return;
        if (res?.ok) {
          setSession(res.session);
          setAwards(res.awards);
          sessionStorage.setItem(SESSION_KEY, res.session);
        } else if (res?.session) {
          setSession(res.session);
          setFeedIssue(res.message || "The awards sheet could not be reached.");
        } else {
          sessionStorage.removeItem(SESSION_KEY);
        }
        setBooting(false);
      })
      .catch(() => {
        if (!alive) return;
        sessionStorage.removeItem(SESSION_KEY);
        setBooting(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const handlePin = async (pin) => {
    setGate((g) => ({ ...g, busy: true, error: "" }));
    try {
      const res = await getAwards({ data: { pin } });
      if (res?.ok) {
        sessionStorage.setItem(SESSION_KEY, res.session);
        setSession(res.session);
        setAwards(res.awards);
        setFeedIssue(null);
        setIndex(0);
        setGate({ busy: false, error: "", nonce: 0, locked: false });
        return;
      }
      if (res?.error === "feed_error" && res.session) {
        sessionStorage.setItem(SESSION_KEY, res.session);
        setSession(res.session);
        setFeedIssue(res.message || "The awards sheet could not be reached.");
        setGate({ busy: false, error: "", nonce: 0, locked: false });
        return;
      }
      if (res?.error === "rate_limited") {
        setGate((g) => ({ ...g, busy: false, locked: true, nonce: g.nonce + 1 }));
        return;
      }
      if (res?.error === "not_configured") {
        setGate((g) => ({
          ...g,
          busy: false,
          error: "HOST_PIN is not set in Settings > Secrets yet.",
          nonce: g.nonce + 1,
        }));
        return;
      }
      setGate((g) => ({ ...g, busy: false, error: "That PIN doesn't match.", nonce: g.nonce + 1 }));
    } catch {
      setGate((g) => ({ ...g, busy: false, error: "Could not reach the server.", nonce: g.nonce + 1 }));
    }
  };

  const lock = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
    setAwards(null);
    setFeedIssue(null);
    setIndex(0);
    setGate({ busy: false, error: "", nonce: 0, locked: false });
  }, []);

  const refresh = async () => {
    if (!session) return;
    setRefreshing(true);
    try {
      const res = await getAwards({ data: { session, refresh: true } });
      if (res?.ok) {
        setAwards(res.awards);
        setFeedIssue(null);
        setSession(res.session);
        sessionStorage.setItem(SESSION_KEY, res.session);
      } else if (res?.error === "feed_error") {
        setFeedIssue(res.message || "The awards sheet could not be reached.");
      } else if (res?.error === "unauthorized") {
        lock();
      }
    } catch {
      setFeedIssue("The awards sheet could not be reached.");
    }
    setRefreshing(false);
  };

  if (booting) {
    return (
      <Shell>
        <span className="block h-3 w-3 rotate-45 animate-pulse-glow bg-[#B31B1B]" />
        <p className="mt-6 font-accent text-[15px] uppercase tracking-[0.5em] text-[#A8832F]">
          Loading the stage
        </p>
      </Shell>
    );
  }

  if (!session) {
    return (
      <PinGate
        onSubmit={handlePin}
        busy={gate.busy}
        error={gate.error}
        errorNonce={gate.nonce}
        locked={gate.locked}
        onUnlock={() => setGate((g) => ({ ...g, locked: false, error: "" }))}
      />
    );
  }

  if (feedIssue && !awards) {
    return (
      <Shell>
        <p className="font-accent text-[14px] uppercase tracking-[0.5em] text-[#A8832F]">Awards sheet</p>
        <h1 className="mt-4 font-display text-[44px] leading-tight text-[#B31B1B]">Not reachable</h1>
        <Flourish className="mt-4 w-[360px] text-[#C9A24B]" />
        <p className="mt-6 max-w-[560px] font-body text-[20px] leading-relaxed text-[#111111]/70">
          {feedIssue}
        </p>
        <DiamondRule className="mt-8" />
        <div className="mt-8 flex gap-4">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-sm border border-[#B31B1B] bg-[#B31B1B] px-7 py-3 font-display text-[17px] tracking-[0.14em] text-white transition-colors hover:bg-[#9E1717] disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            TRY AGAIN
          </button>
          <button
            type="button"
            onClick={lock}
            className="flex items-center gap-2 rounded-sm border border-[#C9A24B] bg-white px-7 py-3 font-display text-[17px] tracking-[0.14em] text-[#111111] transition-colors hover:border-[#B31B1B] hover:text-[#B31B1B]"
          >
            <Lock className="h-4 w-4" strokeWidth={1.6} />
            LOCK
          </button>
        </div>
      </Shell>
    );
  }

  if (!awards || awards.length === 0) {
    return (
      <Shell>
        <p className="font-accent text-[14px] uppercase tracking-[0.5em] text-[#A8832F]">Awards sheet</p>
        <h1 className="mt-4 font-display text-[40px] leading-tight text-[#B31B1B]">No awards yet</h1>
        <Flourish className="mt-4 w-[340px] text-[#C9A24B]" />
        <p className="mt-6 max-w-[520px] font-body text-[19px] leading-relaxed text-[#111111]/65">
          The sheet returned an empty list. Add the awards and refresh.
        </p>
        <div className="mt-8 flex gap-4">
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-sm border border-[#B31B1B] bg-[#B31B1B] px-7 py-3 font-display text-[17px] tracking-[0.14em] text-white transition-colors hover:bg-[#9E1717] disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
            REFRESH
          </button>
          <button
            type="button"
            onClick={lock}
            className="rounded-sm border border-[#C9A24B] bg-white px-7 py-3 font-display text-[17px] tracking-[0.14em] text-[#111111] transition-colors hover:border-[#B31B1B] hover:text-[#B31B1B]"
          >
            LOCK
          </button>
        </div>
      </Shell>
    );
  }

  const safeIndex = Math.min(index, awards.length - 1);
  const current = awards[safeIndex];

  return (
    <AwardStage
      key={current.award}
      award={current}
      index={safeIndex}
      total={awards.length}
      session={session}
      onPrev={() => setIndex((i) => Math.max(0, i - 1))}
      onNext={() => setIndex((i) => Math.min(awards.length - 1, i + 1))}
      onGo={(i) => setIndex(i)}
      onLock={lock}
      onRefresh={refresh}
      refreshing={refreshing}
    />
  );
}