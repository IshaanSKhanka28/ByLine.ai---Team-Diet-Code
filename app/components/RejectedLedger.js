"use client";

import { useEffect, useState } from "react";

const CATEGORY_LABEL = {
  hard_filter: "hard filter",
  below_threshold: "below threshold",
  failed_fact_check: "failed fact-check",
};

const POLL_MS = 20000;

function formatTimestamp(iso) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  });
}

export default function RejectedLedger({ agentId }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/agent/rejected?agentId=${agentId}&limit=8`);
        if (!res.ok) throw new Error(`rejected list returned ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setItems(data.rejected);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [agentId]);

  return (
    <section className="rounded-lg border border-wire bg-ink-raised">
      <h2 className="border-b border-wire px-4 py-3 font-head text-xs font-bold uppercase tracking-wider text-dim">
        reject ledger
      </h2>
      <div className="max-h-[28rem] divide-y divide-wire overflow-y-auto">
        {error ? (
          <p className="px-4 py-4 text-xs text-del">{error}</p>
        ) : !items ? (
          <p className="px-4 py-4 text-xs text-dim">reading ledger…</p>
        ) : items.length === 0 ? (
          <p className="px-4 py-4 text-xs text-dim">nothing rejected yet</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-del">
                <span>{CATEGORY_LABEL[item.category] ?? "rejected"}</span>
                {item.score !== null ? <span>score {item.score}</span> : null}
              </div>
              <p className="mt-1 truncate font-head text-xs font-bold text-paper">
                {item.repo}
                {item.tag ? <span className="text-dim"> — {item.tag}</span> : null}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-dim">{item.reason}</p>
              <p className="mt-1 text-[10px] text-dim">{formatTimestamp(item.evaluatedAt)}</p>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
