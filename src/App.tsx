export default function App() {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <strong>AI Inbox</strong>
          <span>Local-first Windows inbox</span>
        </div>
      </aside>
      <section className="main-panel">
        <header className="topbar">
          <div>
            <h1>Inbox</h1>
            <p>Capture screenshots, clipboard text, files, and reminders.</p>
          </div>
        </header>
        <div className="empty-state">
          <h2>Drop something into AI Inbox</h2>
          <p>Captured items appear here immediately, then get summarized in the background.</p>
        </div>
      </section>
    </main>
  );
}
