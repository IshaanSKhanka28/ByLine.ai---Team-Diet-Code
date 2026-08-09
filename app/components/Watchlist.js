import { WATCHLIST } from "@/lib/watchlist";

export default function Watchlist() {
  return (
    <section className="rounded-lg border border-wire bg-ink-raised">
      <h2 className="border-b border-wire px-4 py-3 font-head text-xs font-bold uppercase tracking-wider text-dim">
        watchlist · {WATCHLIST.length} repos
      </h2>
      <div className="flex flex-wrap gap-2 px-4 py-3">
        {WATCHLIST.map((repo) => (
          <span
            key={repo}
            className="rounded-full border border-wire px-2.5 py-1 text-[11px] text-dim"
          >
            {repo}
          </span>
        ))}
      </div>
    </section>
  );
}
