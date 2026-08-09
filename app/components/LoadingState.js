export default function LoadingState() {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 rounded-lg border border-wire bg-ink-raised px-5 py-16 text-center"
    >
      <span aria-hidden="true" className="h-2 w-8 bg-signal motion-safe:animate-pulse" />
      <p className="text-xs text-dim">
        <span className="text-paper">patch</span> is booting — reading recent releases
      </p>
    </div>
  );
}
