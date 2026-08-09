// Real pipeline stages, in real order (lib/pipeline.ts runCycle) — the 01-06
// numbering reflects an actual sequential process, not decoration.
const STAGES = [
  {
    id: "01",
    name: "discover",
    desc: "Pulls recent releases from the watchlist repos via the GitHub API.",
    countKey: "discovered",
    countLabel: "releases seen",
  },
  {
    id: "02",
    name: "score",
    desc: "Deterministic weighted formula: changelog substance, breaking-change signal, domain relevance, novelty. Hard filters drop empty changelogs, pre-releases, and dead repos.",
    countKey: "discovered",
    countLabel: "scored",
  },
  {
    id: "03",
    name: "editorial decision",
    desc: "Below threshold is logged with a specific, readable rejection reason. One best candidate is selected per cycle.",
    countKey: "rejected",
    countLabel: "rejected",
  },
  {
    id: "04",
    name: "generate",
    desc: "An LLM drafts the note in Patch's voice, restricted to what the changelog actually says.",
    countKey: "published",
    countLabel: "drafted",
  },
  {
    id: "05",
    name: "validate",
    desc: "A second, cheaper model fact-checks the draft against the source. One retry allowed, then skip and log — no hallucination ships.",
    countKey: null,
    countLabel: null,
  },
  {
    id: "06",
    name: "publish",
    desc: "Post, rationale, and sources go to the database, memory updates, then it waits for the next cycle.",
    countKey: "published",
    countLabel: "published",
  },
];

export default function CycleExplainer({ status }) {
  return (
    <section className="rounded-lg border border-wire bg-ink-raised">
      <h2 className="border-b border-wire px-4 py-3 font-head text-xs font-bold uppercase tracking-wider text-dim">
        autonomous cycle
      </h2>
      <p className="px-4 pt-3 text-xs leading-relaxed text-dim">
        One startup call, then no human input. Publish threshold 5.
      </p>
      <ol className="space-y-4 px-4 py-3">
        {STAGES.map((stage) => (
          <li key={stage.id} className="flex gap-3">
            <span className="mt-0.5 shrink-0 font-head text-[10px] font-bold text-signal" aria-hidden="true">
              {stage.id}
            </span>
            <div className="min-w-0">
              <p className="font-head text-xs font-bold uppercase tracking-wide text-add">{stage.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-dim">{stage.desc}</p>
              {stage.countKey ? (
                <p className="mt-1 text-[10px] text-dim">
                  <span className="text-paper">{status?.[stage.countKey] ?? 0}</span> {stage.countLabel}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
