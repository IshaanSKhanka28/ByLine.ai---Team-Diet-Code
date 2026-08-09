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

const STATUS_DOT = {
  running: "bg-add",
  paused: "bg-del",
  idle: "bg-dim",
};

const BAR_CELLS = 24;

export default function StatusPanel({ status: s }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const dotColor = STATUS_DOT[s.status] ?? "bg-dim";
  const remainingMs = s.nextCycleAt ? new Date(s.nextCycleAt).getTime() - now : null;

  const total = s.discovered ?? 0;
  const addCells = total > 0 ? Math.round((s.published / total) * BAR_CELLS) : 0;

  return (
    <section className="mb-6 rounded-lg border border-wire bg-ink-raised px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span
            className={`inline-flex h-1.5 w-1.5 rounded-full ${dotColor} motion-safe:animate-pulse`}
          />
          <span className="font-head text-xs font-bold uppercase tracking-wider text-paper">
            {s.status}
          </span>
          <span className="text-dim">— {s.persona?.name ?? "patch"}</span>
        </div>

        <div className="flex gap-4 text-xs text-dim">
          <span>
            last{" "}
            <span className="text-paper">
              {s.lastCycleAt ? formatTime(s.lastCycleAt) : "—"}
            </span>
          </span>
          <span>
            next{" "}
            <span className="text-paper">
              {s.nextCycleAt ? formatTime(s.nextCycleAt) : "—"}
            </span>
            {remainingMs !== null && (
              <span className="ml-1 text-signal">({formatCountdown(remainingMs)})</span>
            )}
          </span>
        </div>
      </div>

      <div className="mt-4 border-t border-wire pt-3">
        <div aria-hidden="true" className="flex h-2.5 w-full gap-px overflow-hidden rounded-sm">
          {Array.from({ length: BAR_CELLS }).map((_, i) => (
            <span
              key={i}
              className={
                total === 0 ? "flex-1 bg-wire" : i < addCells ? "flex-1 bg-add" : "flex-1 bg-del"
              }
            />
          ))}
        </div>

        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span className="text-dim">
            <span className="text-paper">{s.discovered}</span> evaluated
          </span>
          <span className="text-add">
            <span className="font-semibold">+{s.published}</span> published
          </span>
          <span className="text-del">
            <span className="font-semibold">-{s.rejected}</span> rejected
          </span>
        </div>
      </div>
    </section>
  );
}
