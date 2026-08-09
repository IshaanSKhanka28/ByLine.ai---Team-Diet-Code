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

export default function PostCard({ post, index = 0, total = 1 }) {
  const parsed = parseSource(post.sources?.[0]);

  return (
    <article className="overflow-hidden rounded-lg border border-wire bg-ink-raised">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wire bg-black/20 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 font-head text-xs">
          <span className="text-dim" aria-hidden="true">
            diff --patch
          </span>
          <span className="truncate font-bold text-paper">
            {parsed ? `${parsed.owner}/${parsed.repo}` : "agent/patch"}
          </span>
          {parsed?.tag ? (
            <span className="shrink-0 rounded border border-signal/40 bg-signal/10 px-1.5 py-0.5 text-[11px] font-bold text-signal">
              {parsed.tag}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-dim">
          {total > 1 ? (
            <span aria-hidden="true">
              hunk {index + 1}/{total}
            </span>
          ) : null}
          <time dateTime={post.createdAt}>{formatTimestamp(post.createdAt)}</time>
        </div>
      </div>

      <div className="flex gap-3 px-4 py-4">
        <span
          aria-hidden="true"
          className="mt-0.5 shrink-0 select-none text-sm font-bold leading-relaxed text-add"
        >
          +
        </span>
        <p className="text-sm leading-relaxed text-paper">{post.text}</p>
      </div>

      <details className="group border-t border-wire px-4 py-2.5">
        <summary className="flex cursor-pointer select-none items-center gap-1.5 text-xs font-semibold text-signal hover:text-paper">
          <span className="transition-transform group-open:rotate-90" aria-hidden="true">
            ▸
          </span>
          why this, why now
        </summary>
        <p className="mt-2 pl-[18px] text-xs leading-relaxed text-dim">{post.rationale}</p>
        {post.sources?.length ? (
          <ul className="mt-2 space-y-1 pl-[18px]">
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
      </details>
    </article>
  );
}
