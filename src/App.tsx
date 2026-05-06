import { fixtureItems } from "./lib/fixtures";

export default function App() {
  const itemCount = fixtureItems.length;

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
            <p>{itemCount} captured item ready for review.</p>
          </div>
        </header>
        <div className="empty-state">
          <h2>{fixtureItems[0].title}</h2>
          <p>{fixtureItems[0].summary}</p>
        </div>
      </section>
    </main>
  );
}
