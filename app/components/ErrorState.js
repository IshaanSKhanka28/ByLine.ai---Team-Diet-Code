export default function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-del/30 bg-ink-raised px-5 py-10 text-center">
      <p className="text-sm text-paper">couldn&apos;t reach patch</p>
      {message ? <p className="text-xs text-dim">{message}</p> : null}
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded border border-wire px-3 py-1.5 font-head text-xs font-bold text-paper transition-colors hover:border-signal hover:text-signal"
      >
        &gt; retry
      </button>
    </div>
  );
}
