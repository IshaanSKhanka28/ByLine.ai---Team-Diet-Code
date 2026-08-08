"use client";

import { useCallback, useEffect, useState } from "react";
import Header from "./components/Header";
import StatusPanel from "./components/StatusPanel";
import Feed from "./components/Feed";
import LoadingState from "./components/LoadingState";
import ErrorState from "./components/ErrorState";
import EmptyState from "./components/EmptyState";

// Patch is a single fixed persona for this deployment — init is idempotent
// (the backend reuses an existing running agent for the same persona), so
// calling it on every load is safe and just returns the same agentId.
const PERSONA = { name: "Patch", domain: "Open-source AI/ML developer tooling releases" };
const AGENT_ID_STORAGE_KEY = "patch:agentId";
const POLL_MS = 20000;

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `${url} returned ${res.status}`);
  }
  return res.json();
}

async function initAgent() {
  const data = await fetchJson("/api/agent/init", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ persona: PERSONA }),
  });
  return data.agentId;
}

export default function Home() {
  const [agentId, setAgentId] = useState(null);
  const [status, setStatus] = useState(null);
  const [posts, setPosts] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const poll = useCallback(async (id) => {
    try {
      const [statusData, feedData] = await Promise.all([
        fetchJson(`/api/agent/status?agentId=${id}`),
        fetchJson(`/api/agent/feed?agentId=${id}`),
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
          id = await initAgent();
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

  return (
    <div className="flex flex-1 flex-col">
      <Header name={status?.persona?.name} domain={status?.persona?.domain} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={handleRetry} />
        ) : (
          <>
            {status ? <StatusPanel status={status} /> : null}
            {posts && posts.length > 0 ? <Feed posts={posts} /> : <EmptyState />}
          </>
        )}
      </main>
    </div>
  );
}
