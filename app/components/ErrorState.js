export default function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-accent-removed/40 bg-bg-raised px-5 py-10 text-center text-sm">
      <p className="text-text">couldn&apos;t reach patch</p>
      {message ? <p className="text-xs text-text-dim">{message}</p> : null}
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded border border-border px-3 py-1.5 text-xs text-text hover:bg-bg"
      >
        retry
      </button>
    </div>
  );
}
