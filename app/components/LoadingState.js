export default function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-border bg-bg-raised px-5 py-16 text-center text-sm text-text-dim">
      <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-accent-info" />
      warming up...
    </div>
  );
}
