import { useEffect, useState } from "react";
import InboxView from "./components/InboxView";
import Sidebar from "./components/Sidebar";
import { createTextItem, listItems } from "./lib/api";
import { fixtureItems } from "./lib/fixtures";
import type { InboxItem } from "./lib/types";

export default function App() {
  const [activeView, setActiveView] = useState("Inbox");
  const [items, setItems] = useState<InboxItem[]>(fixtureItems);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listItems()
      .then((loadedItems) => {
        setItems(loadedItems);
      })
      .catch(() => {
        setItems(fixtureItems);
      });
  }, []);

  async function handleCaptureText(text: string) {
    setBusy(true);
    setError(null);
    try {
      const item = await createTextItem({
        text,
        sourceType: "manual_text",
        sourceLabel: "Manual",
      });
      setItems((current) => [item, ...current]);
      return true;
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : String(captureError));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <Sidebar activeView={activeView} onChangeView={setActiveView} />
      <section className="main-panel">
        <header className="topbar">
          <div>
            <h1>{activeView}</h1>
            <p>Capture screenshots, clipboard text, files, and reminders.</p>
          </div>
        </header>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        <InboxView items={items} busy={busy} onCaptureText={handleCaptureText} />
      </section>
    </main>
  );
}
