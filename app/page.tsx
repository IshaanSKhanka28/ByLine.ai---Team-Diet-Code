export default function Home() {
  return (
    <main style={{ padding: 24, fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}>
      <h1 style={{ margin: 0 }}>Patch</h1>
      <p style={{ color: "#555" }}>
        Autonomous release-watcher. Dashboard placeholder — the frontend
        (Person&nbsp;1) builds the real UI here.
      </p>
      <p>
        Backend health check:{" "}
        <a href="/api/health">
          <code>/api/health</code>
        </a>
      </p>
    </main>
  );
}
