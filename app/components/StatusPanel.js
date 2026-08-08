"use client";

import { useEffect, useState } from "react";

function formatTime(iso) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatCountdown(ms) {
  if (ms <= 0) return "due now";
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const STATUS_COLOR = {
  running: "bg-accent-added",
  paused: "bg-accent-removed",
  idle: "bg-text-dim",
};

export default function StatusPanel({ status: s }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const dotColor = STATUS_COLOR[s.status] ?? "bg-text-dim";
  const remainingMs = s.nextCycleAt ? new Date(s.nextCycleAt).getTime() - now : null;

  return (
    <section className="mb-6 rounded-md border border-border bg-bg-raised px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span className={`inline-flex h-2 w-2 rounded-full ${dotColor} animate-pulse`} />
          <span className="text-text">{s.status}</span>
          <span className="text-text-dim">— {s.persona?.name ?? "patch"}</span>
        </div>

        <div className="flex gap-4 font-mono text-xs text-text-dim">
          <span>
            last cycle{" "}
            <span className="text-text">{s.lastCycleAt ? formatTime(s.lastCycleAt) : "—"}</span>
          </span>
          <span>
            next cycle{" "}
            <span className="text-text">{s.nextCycleAt ? formatTime(s.nextCycleAt) : "—"}</span>
            {remainingMs !== null && (
              <span className="ml-1 text-accent-info">({formatCountdown(remainingMs)})</span>
            )}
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
