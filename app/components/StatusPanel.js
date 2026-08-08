function formatTime(iso) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

const STATUS_COLOR = {
  running: "bg-accent-added",
  paused: "bg-accent-removed",
  idle: "bg-text-dim",
};

export default function StatusPanel({ status: s }) {
  const dotColor = STATUS_COLOR[s.status] ?? "bg-text-dim";

  return (
    <section className="mb-6 rounded-md border border-border bg-bg-raised px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span className={`inline-flex h-2 w-2 rounded-full ${dotColor} animate-pulse`} />
          <span className="text-text">{s.status}</span>
          <span className="text-text-dim">— {s.persona.name}</span>
        </div>

        <div className="flex gap-4 font-mono text-xs text-text-dim">
          <span>
            last cycle <span className="text-text">{formatTime(s.lastCycleAt)}</span>
          </span>
          <span>
            next cycle <span className="text-text">{formatTime(s.nextCycleAt)}</span>
          </span>
        </div>
      </div>

      <div className="mt-4 flex gap-6 border-t border-border pt-3 font-mono text-sm">
        <span className="text-text-dim">
          discovered <span className="text-text">{s.discovered}</span>
        </span>
        <span className="text-accent-added">
          published <span className="font-semibold">+{s.published}</span>
        </span>
        <span className="text-accent-removed">
          rejected <span className="font-semibold">-{s.rejected}</span>
        </span>
      </div>
    </section>
  );
}