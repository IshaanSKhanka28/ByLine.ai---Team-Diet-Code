export default function Header({
  name = "patch",
  domain = "open-source release watcher",
}) {
  return (
    <header className="border-b border-border bg-bg-raised">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-6 py-4 font-mono">
        <span className="inline-flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent-added" />
        <span className="text-sm text-text">
          <span className="text-text-dim">agent/</span>
          <span className="font-semibold">{name}</span>
        </span>
        <span className="text-text-dim">·</span>
        <span className="text-sm text-text-dim">{domain}</span>
      </div>
    </header>
  );
}
