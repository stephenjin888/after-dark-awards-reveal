export default function TieBanner({ tied = [], onOpen, busy = false, error = "" }) {
  return (
    <div className="pointer-events-none relative z-20 mt-3 flex w-full flex-col items-center">
      <div className="pointer-events-auto flex items-center gap-5 rounded-sm border border-[#C9A24B]/55 bg-[#7A1230]/45 px-7 py-2.5 backdrop-blur-[2px]">
        <span className="font-display text-[26px] font-bold tracking-[0.34em] text-[#E4C97F]">TIE</span>
        <span className="h-8 w-px bg-[#C9A24B]/45" />
        <span className="max-w-[820px] truncate font-body text-[24px] text-[#F3E8D2]/90">
          {tied.join("   ·   ")}
        </span>
        <button
          type="button"
          onClick={onOpen}
          disabled={busy}
          className="rounded-sm border border-[#C9A24B]/70 bg-[#C9A24B]/15 px-6 py-2 font-display text-[17px] tracking-[0.14em] text-[#F3E8D2] transition-colors duration-200 hover:bg-[#C9A24B]/30 disabled:opacity-50"
        >
          {busy ? "OPENING…" : "OPEN LIVE TIE-BREAK VOTE"}
        </button>
      </div>
      {error ? <p className="mt-2 font-accent text-[18px] text-[#E8A0B4]">{error}</p> : null}
    </div>
  );
}