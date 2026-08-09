export default function Header({
  name = "patch",
  domain = "open-source release watcher",
}) {
  return (
    <header className="border-b border-wire bg-ink-raised/80">
      <div className="mx-auto flex max-w-3xl items-center gap-2.5 px-6 py-4">
        <span
          aria-hidden="true"
          className="inline-block h-3 w-1.5 shrink-0 bg-signal motion-safe:animate-[blink_1.1s_steps(1)_infinite]"
        />
        <span className="font-head text-sm font-bold uppercase tracking-[0.14em] text-paper">
          {name}
        </span>
        <span className="text-dim">@</span>
        <span className="text-sm text-dim">releases</span>
        <span className="mx-1 text-wire" aria-hidden="true">
          ·
        </span>
        <span className="truncate text-xs text-dim">{domain}</span>
      </div>
    </header>
  );
}
