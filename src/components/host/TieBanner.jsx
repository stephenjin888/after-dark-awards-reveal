export default function TieBanner({ tied = [], onOpen, busy = false, error = "" }) {
  return (
    <div className="pointer-events-none relative z-20 mt-3 flex w-full flex-col items-center">
      <div className="pointer-events-auto flex items-center gap-5 rounded-sm border border-[#C9A24B] bg-[#B31B1B] px-7 py-2.5 shadow-[0_12px_34px_rgba(17,17,17,0.18)]">
        <span className="font-display text-[26px] font-bold tracking-[0.34em] text-white">TIE</span>
        <span className="h-8 w-px bg-white/40" />
        <span className="max-w-[820px] truncate font-body text-[24px] text-white">
          {tied.join("   ·   ")}
        </span>
        <button
          type="button"
          onClick={onOpen}
          disabled={busy}
          className="rounded-sm border border-[#C9A24B] bg-white px-6 py-2 font-display text-[17px] tracking-[0.14em] text-[#111111] transition-colors duration-200 hover:border-[#111111] disabled:opacity-60"
        >
          {busy ? "OPENING…" : "OPEN LIVE TIE-BREAK VOTE"}
        </button>
      </div>
      {error ? <p className="mt-2 font-accent text-[18px] text-[#8A1414]">{error}</p> : null}
    </div>
  );
}