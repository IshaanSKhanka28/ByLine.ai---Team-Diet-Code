const MODES = [
  { id: "ok", label: "ok" },
  { id: "slow", label: "slow" },
  { id: "error", label: "error" },
  { id: "timeout", label: "timeout" },
];

export default function DevHarness({ mode, onModeChange, onRerun }) {
  return (
    <section className="rounded-lg border border-wire bg-ink-raised">
      <h2 className="border-b border-wire px-4 py-3 font-head text-xs font-bold uppercase tracking-wider text-dim">
        <span aria-hidden="true">&gt;_</span> request state harness
      </h2>
      <div className="px-4 py-3">
        <p className="mb-2 text-[11px] uppercase tracking-wider text-dim">simulate response</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Simulate response condition">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              aria-pressed={mode === m.id}
              className={`rounded border px-3 py-1.5 font-head text-xs font-bold transition-colors ${
                mode === m.id
                  ? "border-add bg-add/10 text-add"
                  : "border-wire text-dim hover:border-signal hover:text-signal"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRerun}
          className="mt-3 w-full rounded border border-wire px-3 py-2 font-head text-xs font-bold text-paper transition-colors hover:border-signal hover:text-signal"
        >
          re-run init + feed
        </button>
        {mode !== "ok" ? (
          <p className="mt-2 text-[10px] text-signal">
            simulating &quot;{mode}&quot; — real requests are being intercepted
          </p>
        ) : null}
      </div>
    </section>
  );
}
