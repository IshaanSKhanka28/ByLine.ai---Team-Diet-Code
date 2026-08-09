"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Hero from "./components/Hero";
import Feed from "./components/Feed";
import RejectedLedger from "./components/RejectedLedger";
import CycleExplainer from "./components/CycleExplainer";
import Watchlist from "./components/Watchlist";
import DevHarness from "./components/DevHarness";
import LoadingState from "./components/LoadingState";
import ErrorState from "./components/ErrorState";
import EmptyState from "./components/EmptyState";
import { WATCHLIST } from "@/lib/watchlist";

// Patch is a single fixed persona for this deployment — init is idempotent
// (the backend reuses an existing running agent for the same persona), so
// calling it on every load is safe and just returns the same agentId.
const PERSONA = { name: "Patch", domain: "Open-source AI/ML developer tooling releases" };
const AGENT_ID_STORAGE_KEY = "patch:agentId";
const POLL_MS = 20000;
const SIMULATED_SLOW_MS = 3000;

/**
 * Wraps fetch with the dev harness's simulation modes (DevHarness.js):
 * "error" throws without hitting the network, "timeout" hangs forever,
 * "slow" adds an artificial delay before the real request. "ok" is a
 * plain passthrough. This lets loading/error states be previewed on
 * demand instead of having to fake real network conditions by hand.
 */
async function fetchJson(url, options, simMode = "ok") {
  if (simMode === "error") {
    throw new Error("(simulated) network error");
  }
  if (simMode === "timeout") {
    await new Promise(() => {});
  }
  if (simMode === "slow") {
    await new Promise((resolve) => setTimeout(resolve, SIMULATED_SLOW_MS));
  }
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `${url} returned ${res.status}`);
  }
  return res.json();
}

export default function Home() {
  const [agentId, setAgentId] = useState(null);
  const [status, setStatus] = useState(null);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simMode, setSimMode] = useState("ok");

  // Interval callbacks close over stale state, so route the live sim mode
  // through a ref rather than re-creating the poll interval on every change.
  const simModeRef = useRef("ok");
  useEffect(() => {
    simModeRef.current = simMode;
  }, [simMode]);

  const poll = useCallback(async (id) => {
    try {
      const mode = simModeRef.current;
      const [statusData, feedData] = await Promise.all([
        fetchJson(`/api/agent/status?agentId=${id}`, undefined, mode),
        fetchJson(`/api/agent/feed?agentId=${id}`, undefined, mode),
      ]);
      setStatus(statusData);
      setPosts(feedData.posts);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let intervalId;

    async function bootstrap() {
      try {
        let id = window.localStorage.getItem(AGENT_ID_STORAGE_KEY);
        if (!id) {
          const data = await fetchJson("/api/agent/init", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ persona: PERSONA }),
          });
          id = data.agentId;
          window.localStorage.setItem(AGENT_ID_STORAGE_KEY, id);
        }
        if (cancelled) return;
        setAgentId(id);
        await poll(id);
        intervalId = setInterval(() => poll(id), POLL_MS);
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [poll]);

  function handleRetry() {
    setError(null);
    if (agentId) {
      setLoading(true);
      poll(agentId);
    } else {
      // init itself failed — start over from scratch
      window.localStorage.removeItem(AGENT_ID_STORAGE_KEY);
      window.location.reload();
    }
  }

  function handleRerun() {
    if (!agentId) return;
    setLoading(true);
    setError(null);
    poll(agentId);
  }

  return (
    <div className="flex flex-1 flex-col">
      <Hero status={status} watchlistCount={WATCHLIST.length} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {loading ? (
              <LoadingState />
            ) : error ? (
              <ErrorState message={error} onRetry={handleRetry} />
            ) : posts && posts.length > 0 ? (
              <Feed posts={posts} />
            ) : (
              <EmptyState />
            )}
          </div>

          <aside className="flex flex-col gap-6">
            <RejectedLedger agentId={agentId} />
            <CycleExplainer status={status} />
            <Watchlist />
            <DevHarness mode={simMode} onModeChange={setSimMode} onRerun={handleRerun} />
          </aside>
        </div>
      </main>
    </div>
  );
}
