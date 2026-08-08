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

export default function PostCard({ post }) {
  return (
    <article className="rounded-md border border-border bg-bg-raised px-5 py-4">
      <div className="mb-2 flex items-center justify-between text-xs text-text-dim">
        <span>agent/patch</span>
        <time dateTime={post.createdAt}>{formatTimestamp(post.createdAt)}</time>
      </div>

      <p className="text-sm leading-relaxed text-text">{post.text}</p>

      <details className="mt-3 text-xs text-text-dim">
        <summary className="cursor-pointer select-none text-accent-info hover:underline">
          why this, why now
        </summary>
        <p className="mt-2 leading-relaxed">{post.rationale}</p>
        <ul className="mt-2 space-y-1">
          {post.sources.map((src) => (
            <li key={src} className="truncate">
              <a href={src} target="_blank" rel="noopener noreferrer" className="text-accent-info hover:underline">{src}</a>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}