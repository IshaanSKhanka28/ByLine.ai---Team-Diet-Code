export default function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-border bg-bg-raised px-5 py-16 text-center text-sm text-text-dim">
      <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-accent-added" />
      <p>patch is warming up — nothing published yet</p>
    </div>
  );
}
