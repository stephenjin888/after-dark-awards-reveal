import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Flourish } from "@/components/stage/Ornaments";
import { voteGetOpenRound, voteSubmit } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

const NETID_RE = /^[a-z]{2,4}[0-9]{1,5}$/i;

export default function VoteScreen() {
  const [loading, setLoading] = useState(true);
  const [round, setRound] = useState(null);
  const [candidate, setCandidate] = useState("");
  const [name, setName] = useState("");
  const [netid, setNetid] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState("");
  const roundRef = useRef(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const res = await voteGetOpenRound();
        if (!alive) return;
        const next = res?.ok ? res.round : null;
        setRound(next);
        if (next?.id && next.id !== roundRef.current) {
          roundRef.current = next.id;
          setCandidate("");
          setDone(false);
          setNotice("");
        }
      } catch {
        // transient network issue, keep polling
      } finally {
        if (alive) setLoading(false);
      }
    };

    load();
    const id = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const netidOk = NETID_RE.test(netid.trim());
  const canSubmit = Boolean(candidate) && name.trim().length > 0 && netidOk && !busy;

  const submit = async () => {
    if (!round || !canSubmit) return;
    setBusy(true);
    setNotice("");
    try {
      const res = await voteSubmit({
        data: { roundId: round.id, name: name.trim(), netid: netid.trim(), candidate },
      });
      if (res?.ok && res.status === "counted") {
        setDone(true);
      } else if (res?.status === "already") {
        setNotice("This NetID has already voted in this round.");
      } else if (res?.status === "closed") {
        setNotice("This vote just closed.");
      } else if (res?.status === "invalid_netid") {
        setNotice("That NetID doesn't look right. Example: ab123.");
      } else {
        setNotice("Something went wrong. Please try again.");
      }
    } catch {
      setNotice("Something went wrong. Please try again.");
    }
    setBusy(false);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#0B0810]">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 60% at 50% 0%, #241B33 0%, #151020 45%, #0A0710 100%)",
        }}
      />

      <main className="relative mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-5 pb-10 pt-10">
        <header className="text-center">
          <p className="font-accent text-[11px] uppercase tracking-[0.42em] text-[#C9A24B]/75">
            After Dark · Masquerade Ball
          </p>
          <h1 className="mt-3 font-display text-[34px] font-bold leading-tight text-[#F3E8D2]">
            Tie-break vote
          </h1>
          <Flourish className="mx-auto mt-3 w-[220px] text-[#C9A24B]/70" />
        </header>

        {loading ? (
          <div className="mt-16 flex flex-col items-center">
            <span className="block h-2.5 w-2.5 rotate-45 animate-pulse-glow bg-[#C9A24B]" />
          </div>
        ) : !round ? (
          <div className="mt-16 text-center">
            <p className="font-body text-[20px] leading-relaxed text-[#F3E8D2]/70">
              No vote is open right now. Hang tight.
            </p>
            <p className="mt-3 font-accent text-[15px] text-[#F3E8D2]/35">
              This page updates by itself when a tie-break opens.
            </p>
          </div>
        ) : done ? (
          <div className="mt-14 text-center animate-rise">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A24B]/60 bg-[#7A1230]/35">
              <Check className="h-8 w-8 text-[#E4C97F]" strokeWidth={1.6} />
            </span>
            <h2 className="mt-6 font-display text-[26px] text-[#F3E8D2]">Vote counted</h2>
            <p className="mt-3 font-body text-[17px] leading-relaxed text-[#F3E8D2]/60">
              Thank you. Watch the projector for the result.
            </p>
          </div>
        ) : (
          <div className="mt-8 animate-rise">
            <p className="text-center font-accent text-[12px] uppercase tracking-[0.36em] text-[#C9A24B]/70">
              {round.award}
            </p>
            <p className="mt-4 text-center font-body text-[17px] text-[#F3E8D2]/60">
              Choose one name.
            </p>

            <div className="mt-4 space-y-3">
              {round.candidates.map((entry) => {
                const active = candidate === entry;
                return (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setCandidate(entry)}
                    className={cn(
                      "flex w-full min-h-[58px] items-center justify-between gap-3 rounded-sm border px-5 py-3 text-left transition-all duration-150",
                      active
                        ? "border-[#C9A24B] bg-[#7A1230]/50 shadow-[0_0_28px_rgba(201,162,75,0.18)]"
                        : "border-[#C9A24B]/25 bg-[#14101C]/70"
                    )}
                  >
                    <span className="min-w-0 break-words font-body text-[19px] leading-snug text-[#F3E8D2]">
                      {entry}
                    </span>
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                        active ? "border-[#E4C97F] bg-[#C9A24B]" : "border-[#C9A24B]/40"
                      )}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-[#14101C]" strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-3">
              <label className="block">
                <span className="font-accent text-[11px] uppercase tracking-[0.34em] text-[#C9A24B]/70">
                  Your name
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  placeholder="First and last"
                  className="mt-2 h-[54px] w-full rounded-sm border border-[#C9A24B]/25 bg-[#14101C]/80 px-4 font-body text-[18px] text-[#F3E8D2] outline-none transition-colors placeholder:text-[#F3E8D2]/25 focus:border-[#C9A24B]/80"
                />
              </label>

              <label className="block">
                <span className="font-accent text-[11px] uppercase tracking-[0.34em] text-[#C9A24B]/70">
                  Your NetID
                </span>
                <input
                  value={netid}
                  onChange={(event) => setNetid(event.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="ab123"
                  className="mt-2 h-[54px] w-full rounded-sm border border-[#C9A24B]/25 bg-[#14101C]/80 px-4 font-body text-[18px] lowercase text-[#F3E8D2] outline-none transition-colors placeholder:text-[#F3E8D2]/25 focus:border-[#C9A24B]/80"
                />
                {netid.length > 0 && !netidOk ? (
                  <span className="mt-1.5 block font-accent text-[13px] text-[#E8A0B4]">
                    Use letters then numbers, like ab123.
                  </span>
                ) : null}
              </label>
            </div>

            {notice ? (
              <p className="mt-4 rounded-sm border border-[#E8A0B4]/35 bg-[#7A1230]/25 px-4 py-3 font-accent text-[15px] text-[#F3D9E1]">
                {notice}
              </p>
            ) : null}

            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="mt-6 h-[58px] w-full rounded-sm border border-[#C9A24B] bg-[#C9A24B] font-display text-[18px] tracking-[0.2em] text-[#14101C] transition-all duration-150 active:scale-[0.99] disabled:border-[#C9A24B]/20 disabled:bg-[#C9A24B]/15 disabled:text-[#F3E8D2]/35"
            >
              {busy ? "SENDING…" : "CAST VOTE"}
            </button>

            <p className="mt-4 text-center font-accent text-[13px] text-[#F3E8D2]/30">
              One vote per NetID. Results appear on the projector.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}