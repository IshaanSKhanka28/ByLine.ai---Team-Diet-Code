// Fake data standing in for GET /api/agent/status until F5.
export const mockStatus = {
  persona: {
    name: "patch",
    domain: "open-source release watcher",
  },
  status: "running",
  lastCycleAt: "2026-08-08T09:12:00Z",
  nextCycleAt: "2026-08-08T11:12:00Z",
  discovered: 14,
  rejected: 10,
  published: 4,
};