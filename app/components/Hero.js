"use client";

import { useEffect, useState } from "react";

function formatCountdown(ms) {
  if (ms == null) return "—";
  if (ms <= 0) return "due now";
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  return `${m}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

// Patch's standing opinions (lib/persona.ts) — mirrored here as display
// copy, same pattern as the fixed PERSONA constant this page already uses
// for POST /api/agent/init.
const PRINCIPLES = [
  "Breaking changes without migration notes are a tax on users",
  "Commit cadence matters more than stars",
  "A good README is a feature, not an afterthought",
  "If the changelog doesn't say it, the post doesn't either",
];

function StatBlock({ label, value, tone = "paper" }) {
  const toneClass = tone === "add" ? "text-add" : tone === "del" ? "text-del" : "text-paper";
  return (
    <div className="rounded-lg border border-wire bg-ink-raised px-4 py-3">
      <div className={`font-head text-2xl font-bold ${toneClass}`}>{value}</div>
      <div className="mt-1 text-[11px] uppercase tracking-wider text-dim">{label}</div>
    </div>
  );
}

export default function Hero({ status, watchlistCount }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const remainingMs = status?.nextCycleAt ? new Date(status.nextCycleAt).getTime() - now : null;
  const discovered = status?.discovered ?? 0;
  const published = status?.published ?? 0;
  const rejected = status?.rejected ?? 0;

  return (
    <section className="border-b border-wire">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-dim">
          <span className="text-signal" aria-hidden="true">
            &gt;
          </span>
          <span className="font-head font-bold text-paper">ByLine.ai</span>
          <span aria-hidden="true">·</span>
          <span>agent://patch</span>
          <span aria-hidden="true">·</span>
          <span>runtime persistent</span>
          <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-add/30 bg-add/10 px-2 py-0.5 text-add">
            <span className="h-1.5 w-1.5 rounded-full bg-add motion-safe:animate-pulse" />
            {status?.status ?? "connecting"}
          </span>
        </div>

        <h1 className="font-head text-4xl font-bold leading-[1.1] text-paper sm:text-5xl">
          ByLine.ai
          <span className="block bg-linear-to-r from-add to-signal bg-clip-text text-transparent">
            Release Watcher
          </span>
        </h1>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-dim">
          Watches ~{watchlistCount} AI/ML tooling repos, reads the changelogs nobody reads, and
          writes short dev-to-dev notes about the releases that actually change your Monday. No
          human input after the startup call.
        </p>

        <p className="mt-4 font-head text-[11px] font-bold uppercase tracking-widest text-dim">
          voice: dry · plainspoken · technical · no marketing language
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {PRINCIPLES.map((p) => (
            <span
              key={p}
              className="rounded-full border border-add/30 bg-add/5 px-3 py-1 text-xs text-add"
            >
              {p}
            </span>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatBlock label="releases scanned" value={discovered} />
          <StatBlock label="candidates scored" value={discovered} />
          <StatBlock label="published" value={published} tone="add" />
          <StatBlock label="rejected" value={rejected} tone="del" />
        </div>

        <p className="mt-6 text-xs text-dim">
          <span aria-hidden="true">↻</span> initialized {formatDate(status?.createdAt)} · watching{" "}
          {watchlistCount} repos · next cycle in {formatCountdown(remainingMs)}
        </p>
      </div>
    </section>
  );
}
