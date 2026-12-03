import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { hostCancelRound, hostCloseRound, hostRoundResults } from "@/lib/server-fns";

export default function TiePanel({ round, session, onRevealWinner, onRevote, onSpinTied, onCancel }) {
  const [live, setLive] = useState(null);
  const [final, setFinal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState("");
  const [origin, setOrigin] = useState("");
  const [error, setError] = useState("");
  const closedRef = useRef(false);

  useEffect(() => {
    closedRef.current = false;
    setFinal(null);
    setLive(null);
    setError("");
  }, [round.id]);

  useEffect(() => {
    setOrigin(window.location.origin);
    let alive = true;
    QRCode.toDataURL(`${window.location.origin}/vote`, {
      margin: 1,
      width: 760,
      errorCorrectionLevel: "M",
      color: { dark: "#14101C", light: "#F7EFDD" },
    })
      .then((data) => {
        if (alive) setQr(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (closedRef.current) return;
      const res = await hostRoundResults({ data: { session, roundId: round.id } });
      if (alive && res?.ok) setLive(res);
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [round.id, session]);

  const view = final || live;
  const counts = view?.counts || round.candidates.map((candidate) => ({ candidate, votes: 0 }));
  const total = view?.total || 0;
  const leaders = view?.leaders || [];
  const stillTied = Boolean(final) && leaders.length !== 1;

  const handleClose = async () => {
    setBusy(true);
    setError("");
    const res = await hostCloseRound({ data: { session, roundId: round.id } });
    setBusy(false);
    if (!res?.ok) {
      setError("Could not close the vote. Check the host session.");
      return;
    }
    closedRef.current = true;
    setFinal(res);
    setLive(res);
    if (res.leaders?.length === 1) onRevealWinner(res.leaders[0]);
  };

  const handleCancel = async () => {
    setBusy(true);
    await hostCancelRound({ data: { session, roundId: round.id } });
    setBusy(false);
    onCancel();
  };

  const shortUrl = origin ? `${origin.replace(/^https?:\/\//, "")}/vote` : "/vote";

  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#07050C]/95 animate-fade-in">
      <div className="ink-panel relative flex h-[900px] w-[1640px] gap-14 rounded-sm px-14 py-12">
        <div className="flex w-[360px] shrink-0 flex-col items-center justify-center">
          <p className="text-center font-accent text-[19px] uppercase tracking-[0.44em] text-[#C9A24B]/80">
            Vote on your phone
          </p>
          <div className="mt-6 rounded-sm border border-[#C9A24B]/45 bg-[#F7EFDD] p-4 shadow-[0_0_60px_rgba(201,162,75,0.18)]">
            {qr ? (
              <img src={qr} alt="Scan to open the tie-break vote" className="h-[292px] w-[292px]" />
            ) : (
              <div className="h-[292px] w-[292px] animate-pulse bg-[#14101C]/10" />
            )}
          </div>
          <p className="mt-7 max-w-full break-words text-center font-body text-[27px] leading-tight text-[#F3E8D2]">
            {shortUrl}
          </p>
          <p className="mt-2 font-accent text-[15px] uppercase tracking-[0.3em] text-[#F3E8D2]/35">
            Round {round.round_number || 1}
          </p>
        </div>

        <div className="w-px shrink-0 bg-[#C9A24B]/25" />

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <p className="font-accent text-[18px] uppercase tracking-[0.42em] text-[#C9A24B]/80">
                {final ? "Vote closed" : "Live tie-break vote"}
              </p>
              <h2 className="mt-2 truncate font-display text-[44px] font-bold leading-tight text-[#F3E8D2]">
                {round.award}
              </h2>
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <span className="font-accent text-[14px] uppercase tracking-[0.34em] text-[#F3E8D2]/40">
                Total votes
              </span>
              <span className="font-display text-[62px] leading-none text-[#E4C97F]">{total}</span>
            </div>
          </div>

          <div className="mt-7 flex-1 space-y-4 overflow-y-auto pr-2">
            {counts.map((row) => {
              const pct = total ? Math.round((row.votes / total) * 100) : 0;
              const leading = total > 0 && row.votes === Math.max(...counts.map((c) => c.votes));
              return (
                <div key={row.candidate}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="truncate font-body text-[26px] text-[#F3E8D2]">{row.candidate}</span>
                    <span className="shrink-0 font-display text-[26px] text-[#E4C97F]">{row.votes}</span>
                  </div>
                  <div className="mt-1.5 h-[18px] w-full overflow-hidden rounded-sm border border-[#C9A24B]/25 bg-[#14101C]">
                    <div
                      className="h-full transition-[width] duration-700 ease-out"
                      style={{
                        width: `${pct}%`,
                        background: leading
                          ? "linear-gradient(90deg, #C9A24B 0%, #E4C97F 100%)"
                          : "linear-gradient(90deg, #7A1230 0%, #B0803A 100%)",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {final && stillTied ? (
            <p className="mt-4 font-accent text-[21px] text-[#E8A0B4]">
              {leaders.length > 1
                ? `Still tied: ${leaders.join(" · ")}`
                : "No votes were cast in this round."}
            </p>
          ) : null}
          {error ? <p className="mt-3 font-accent text-[19px] text-[#E8A0B4]">{error}</p> : null}

          <div className="mt-6 flex items-center justify-end gap-4 border-t border-[#C9A24B]/20 pt-6">
            {!final ? (
              <>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={busy}
                  className="rounded-sm border border-[#C9A24B]/35 px-8 py-3 font-display text-[19px] tracking-[0.16em] text-[#F3E8D2]/70 transition-colors hover:border-[#C9A24B]/70 hover:text-[#F3E8D2] disabled:opacity-40"
                >
                  CANCEL ROUND
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={busy}
                  className="rounded-sm border border-[#C9A24B]/70 bg-[#C9A24B] px-10 py-3 font-display text-[19px] tracking-[0.16em] text-[#14101C] transition-transform hover:scale-[1.02] disabled:opacity-50"
                >
                  {busy ? "CLOSING…" : "CLOSE VOTE"}
                </button>
              </>
            ) : stillTied ? (
              <>
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-sm border border-[#C9A24B]/35 px-7 py-3 font-display text-[18px] tracking-[0.14em] text-[#F3E8D2]/70 transition-colors hover:border-[#C9A24B]/70 hover:text-[#F3E8D2]"
                >
                  DONE
                </button>
                {leaders.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRevote(leaders)}
                    disabled={busy}
                    className="rounded-sm border border-[#C9A24B]/60 px-7 py-3 font-display text-[18px] tracking-[0.14em] text-[#F3E8D2] transition-colors hover:bg-[#7A1230]/40 disabled:opacity-40"
                  >
                    RE-VOTE
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onSpinTied(leaders)}
                  disabled={leaders.length < 2}
                  className="rounded-sm border border-[#C9A24B]/70 bg-[#C9A24B] px-8 py-3 font-display text-[18px] tracking-[0.14em] text-[#14101C] transition-transform hover:scale-[1.02] disabled:opacity-40"
                >
                  SPIN THE TIED NAMES
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-sm border border-[#C9A24B]/60 px-9 py-3 font-display text-[18px] tracking-[0.14em] text-[#F3E8D2]"
              >
                DONE
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}