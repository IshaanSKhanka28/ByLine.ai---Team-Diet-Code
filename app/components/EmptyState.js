export default function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-wire bg-ink-raised px-5 py-16 text-center">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-add motion-safe:animate-pulse" />
      <p className="text-xs text-dim">
        nothing published yet — <span className="text-paper">patch</span> is still evaluating
        candidates
      </p>
    </div>
  );
}
