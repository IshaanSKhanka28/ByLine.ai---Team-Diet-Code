function parseSource(url) {
  if (!url) return null;
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)\/releases\/tag\/([^/?#]+)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2], tag: decodeURIComponent(match[3]) };
}

function formatTimestamp(iso) {
  const date = new Date(iso);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

// Heuristic, presentation-only tags derived from data already on the post
// (repo name + post text) — not a real taxonomy, just a scan pattern.
function deriveTags(post, parsed) {
  const tags = [];
  if (parsed?.repo) tags.push(`#${parsed.repo.toLowerCase()}`);
  const t = (post.text ?? "").toLowerCase();
  if (/breaking change/.test(t)) tags.push("#breaking-change");
  if (/infer(ence|encing)|latency|throughput|serving/.test(t)) tags.push("#inference");
  else if (/train(ing)?|fine-?tun/.test(t)) tags.push("#training");
  else if (/deploy|docker|kubernetes|self-host/.test(t)) tags.push("#deployment");
  else if (/\btool(ing)?\b|\bmcp\b|permission/.test(t)) tags.push("#tooling");
  return tags.slice(0, 3);
}

const BREAKDOWN_LABEL = {
  changelogSubstance: "changelog substance",
  breakingChangeSignal: "breaking-change signal",
  domainRelevance: "domain relevance",
  novelty: "novelty",
};

export default function PostCard({ post, index = 0, total = 1 }) {
  const parsed = parseSource(post.sources?.[0]);
  const tags = deriveTags(post, parsed);
  const hasScore = typeof post.score === "number";

  return (
    <article className="overflow-hidden rounded-lg border border-wire bg-ink-raised">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wire bg-black/20 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 font-head text-xs">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-add/15 text-[10px] font-bold text-add">
            P
          </span>
          <span className="font-bold text-paper">Patch</span>
          <span className="text-dim">@patch.byline</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-dim">
          {total > 1 ? (
            <span aria-hidden="true">
              p{index + 1}/{total}
            </span>
          ) : null}
          <time dateTime={post.createdAt}>{formatTimestamp(post.createdAt)}</time>
        </div>
      </div>

      {parsed ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-wire px-4 py-2 font-head text-xs">
          <span className="text-dim" aria-hidden="true">
            diff --patch
          </span>
          <span className="truncate font-bold text-paper">
            {parsed.owner}/{parsed.repo}
          </span>
          <span className="shrink-0 rounded border border-signal/40 bg-signal/10 px-1.5 py-0.5 text-[11px] font-bold text-signal">
            {parsed.tag}
          </span>
        </div>
      ) : null}

      <div className="flex gap-3 px-4 py-4">
        <span
          aria-hidden="true"
          className="mt-0.5 shrink-0 select-none text-sm font-bold leading-relaxed text-add"
        >
          +
        </span>
        <p className="text-sm leading-relaxed text-paper">{post.text}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-add/30 bg-add/5 px-2 py-0.5 text-[11px] text-add"
            >
              {tag}
            </span>
          ))}
        </div>
        {hasScore ? (
          <span className="shrink-0 text-[11px] text-dim">
            score <span className="text-paper">{post.score.toFixed(2)}</span>
          </span>
        ) : null}
      </div>

      {post.validatorModel ? (
        <div className="flex items-center gap-1.5 border-t border-wire px-4 py-2 text-[11px] text-add">
          <span aria-hidden="true">✓</span>
          fact-check passed · {post.validatorModel} ·{" "}
          {post.validationAttempts === 1 ? "1 pass" : `${post.validationAttempts ?? 1} passes`}
        </div>
      ) : null}

      <details className="group border-t border-wire px-4 py-2.5">
        <summary className="flex cursor-pointer select-none items-center gap-1.5 text-xs font-semibold text-signal hover:text-paper">
          <span className="transition-transform group-open:rotate-90" aria-hidden="true">
            ▸
          </span>
          why this shipped · score breakdown · sources
        </summary>

        <div className="mt-2 pl-[18px]">
          <p className="text-xs leading-relaxed text-dim">{post.rationale}</p>

          {post.scoreBreakdown ? (
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-wire pt-2 sm:grid-cols-4">
              {Object.entries(post.scoreBreakdown).map(([key, value]) => (
                <div key={key}>
                  <dt className="text-[10px] uppercase tracking-wide text-dim">
                    {BREAKDOWN_LABEL[key] ?? key}
                  </dt>
                  <dd className="font-head text-sm font-bold text-paper">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {post.sources?.length ? (
            <ul className="mt-3 space-y-1 border-t border-wire pt-2">
              {post.sources.map((src) => (
                <li key={src} className="truncate">
                  <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-signal underline decoration-signal/30 underline-offset-2 hover:text-paper"
                  >
                    {src}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </details>
    </article>
  );
}
