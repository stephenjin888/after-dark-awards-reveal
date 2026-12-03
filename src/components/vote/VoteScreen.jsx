import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { CornerFiligree, Flourish } from "@/components/stage/Ornaments";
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
    <div className="parchment relative min-h-screen w-full overflow-x-hidden">
      <div className="pointer-events-none absolute inset-3 border border-[#B31B1B]/20" />
      <div className="pointer-events-none absolute inset-5 border border-[#C9A24B]/40" />
      <CornerFiligree className="pointer-events-none absolute left-3 top-3 h-24 w-24 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute right-3 top-3 h-24 w-24 rotate-90 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute bottom-3 right-3 h-24 w-24 rotate-180 text-[#C9A24B]" />
      <CornerFiligree className="pointer-events-none absolute bottom-3 left-3 h-24 w-24 -rotate-90 text-[#C9A24B]" />

      <main className="relative mx-auto flex min-h-screen w-full max-w-[460px] flex-col px-5 pb-10 pt-10">
        <header className="text-center">
          <p className="font-accent text-[11px] uppercase tracking-[0.42em] text-[#A8832F]">
            After Dark · Masquerade Ball
          </p>
          <h1 className="mt-3 font-display text-[34px] font-bold leading-tight text-[#B31B1B]">
            Tie-break vote
          </h1>
          <Flourish className="mx-auto mt-3 w-[220px] text-[#C9A24B]" />
        </header>

        {loading ? (
          <div className="mt-16 flex flex-col items-center">
            <span className="block h-2.5 w-2.5 rotate-45 animate-pulse-glow bg-[#B31B1B]" />
          </div>
        ) : !round ? (
          <div className="mt-16 text-center">
            <p className="font-body text-[20px] leading-relaxed text-[#111111]/75">
              No vote is open right now. Hang tight.
            </p>
            <p className="mt-3 font-accent text-[15px] text-[#111111]/45">
              This page updates by itself when a tie-break opens.
            </p>
          </div>
        ) : done ? (
          <div className="mt-14 text-center animate-rise">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A24B] bg-[#B31B1B]">
              <Check className="h-8 w-8 text-white" strokeWidth={1.8} />
            </span>
            <h2 className="mt-6 font-display text-[26px] text-[#B31B1B]">Vote counted</h2>
            <p className="mt-3 font-body text-[17px] leading-relaxed text-[#111111]/65">
              Thank you. Watch the projector for the result.
            </p>
          </div>
        ) : (
          <div className="mt-8 animate-rise">
            <p className="text-center font-accent text-[12px] uppercase tracking-[0.36em] text-[#A8832F]">
              {round.award}
            </p>
            <p className="mt-4 text-center font-body text-[17px] text-[#111111]/65">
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
                        ? "border-[#B31B1B] bg-[#B31B1B] shadow-[0_10px_26px_rgba(179,27,27,0.22)]"
                        : "border-[#C9A24B] bg-white"
                    )}
                  >
                    <span
                      className={cn(
                        "min-w-0 break-words font-body text-[19px] leading-snug",
                        active ? "text-white" : "text-[#111111]"
                      )}
                    >
                      {entry}
                    </span>
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                        active ? "border-white bg-white" : "border-[#C9A24B]"
                      )}
                    >
                      {active ? <Check className="h-3.5 w-3.5 text-[#B31B1B]" strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-3">
              <label className="block">
                <span className="font-accent text-[11px] uppercase tracking-[0.34em] text-[#A8832F]">
                  Your name
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  placeholder="First and last"
                  className="mt-2 h-[54px] w-full rounded-sm border border-[#C9A24B] bg-white px-4 font-body text-[18px] text-[#111111] outline-none transition-colors placeholder:text-[#111111]/30 focus:border-[#B31B1B]"
                />
              </label>

              <label className="block">
                <span className="font-accent text-[11px] uppercase tracking-[0.34em] text-[#A8832F]">
                  Your NetID
                </span>
                <input
                  value={netid}
                  onChange={(event) => setNetid(event.target.value)}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="ab123"
                  className="mt-2 h-[54px] w-full rounded-sm border border-[#C9A24B] bg-white px-4 font-body text-[18px] lowercase text-[#111111] outline-none transition-colors placeholder:text-[#111111]/30 focus:border-[#B31B1B]"
                />
                {netid.length > 0 && !netidOk ? (
                  <span className="mt-1.5 block font-accent text-[13px] text-[#B31B1B]">
                    Use letters then numbers, like ab123.
                  </span>
                ) : null}
              </label>
            </div>

            {notice ? (
              <p className="mt-4 rounded-sm border border-[#B31B1B]/45 bg-[#F7E4E4] px-4 py-3 font-accent text-[15px] text-[#8A1414]">
                {notice}
              </p>
            ) : null}

            <button
              type="button"
              onClick={submit}
              disabled={!canSubmit}
              className="mt-6 h-[58px] w-full rounded-sm border border-[#B31B1B] bg-[#B31B1B] font-display text-[18px] tracking-[0.2em] text-white transition-all duration-150 hover:bg-[#9E1717] active:scale-[0.99] disabled:border-[#C9A24B]/50 disabled:bg-[#C9A24B]/25 disabled:text-[#111111]/35"
            >
              {busy ? "SENDING…" : "CAST VOTE"}
            </button>

            <p className="mt-4 text-center font-accent text-[13px] text-[#111111]/40">
              One vote per NetID. Results appear on the projector.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}