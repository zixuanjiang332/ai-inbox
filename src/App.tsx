import { useEffect, useState } from "react";
import InboxView from "./components/InboxView";
import PendingView from "./components/PendingView";
import SearchView from "./components/SearchView";
import SettingsView from "./components/SettingsView";
import Sidebar from "./components/Sidebar";
import TodayView from "./components/TodayView";
import {
  createFileItem,
  createTextItem,
  ingestFolderOnce,
  listHydratedItems,
  previewNotification,
  processHydratedItem,
} from "./lib/api";
import { fixtureItems } from "./lib/fixtures";
import type {
  CreateTextItemRequest,
  FolderIngestResult,
  InboxItem,
  ReminderPreset,
} from "./lib/types";

const reminderPresetLabels: Record<ReminderPreset, string> = {
  "thirty-minutes": "Remind in 30 minutes",
  tonight: "Tonight",
  "tomorrow-morning": "Tomorrow morning",
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const fallbackNotificationBody = "Open this item in AI Inbox.";

function conciseNotificationBody(item: InboxItem): string {
  const text =
    item.reminders[0]?.text ||
    item.todos[0]?.text ||
    item.summary ||
    item.title ||
    item.extractedText ||
    item.originalText ||
    fallbackNotificationBody;
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return fallbackNotificationBody;
  }

  return normalized.length > 140 ? `${normalized.slice(0, 137)}...` : normalized;
}

export function mergeRetryResult(existing: InboxItem, updated: InboxItem): InboxItem {
  return {
    ...existing,
    ...updated,
    tags: updated.tags.length > 0 ? updated.tags : existing.tags,
    todos: updated.todos.length > 0 ? updated.todos : existing.todos,
    reminders: updated.reminders.length > 0 ? updated.reminders : existing.reminders,
  };
}

export default function App() {
  const [activeView, setActiveView] = useState("Inbox");
  const [items, setItems] = useState<InboxItem[]>(fixtureItems);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listHydratedItems()
      .then((loadedItems) => {
        setItems(loadedItems);
      })
      .catch(() => {
        setItems(fixtureItems);
      });
  }, []);

  async function handleCaptureText(
    text: string,
    source: Omit<CreateTextItemRequest, "text"> = {
      sourceType: "manual_text",
      sourceLabel: "Manual",
    },
  ) {
    setBusy(true);
    setError(null);
    try {
      const item = await createTextItem({
        text,
        sourceType: source.sourceType,
        sourceLabel: source.sourceLabel,
      });
      setItems((current) => [item, ...current]);
      return true;
    } catch (captureError) {
      setError(errorMessage(captureError));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleRetry(itemId: string) {
    setError(null);
    try {
      const updated = await processHydratedItem(itemId);
      setItems((current) =>
        current.map((item) => (item.id === itemId ? mergeRetryResult(item, updated) : item)),
      );
    } catch (retryError) {
      setError(errorMessage(retryError));
    }
  }

  async function handlePreviewReminder(item: InboxItem, preset: ReminderPreset) {
    setError(null);
    try {
      await previewNotification(
        `AI Inbox: ${reminderPresetLabels[preset]}`,
        conciseNotificationBody(item),
      );
    } catch (notificationError) {
      setError(errorMessage(notificationError));
    }
  }

  async function handleImportFiles(paths: string[]) {
    setBusy(true);
    setError(null);
    try {
      const results = await Promise.allSettled(paths.map((path) => createFileItem(path)));
      const importedItems = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      if (importedItems.length > 0) {
        setItems((current) => [...importedItems, ...current]);
      }
      const failedCount = results.length - importedItems.length;
      if (failedCount > 0) {
        setError(`${failedCount} ${failedCount === 1 ? "file" : "files"} failed to import.`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleScanWatchFolder(path: string): Promise<FolderIngestResult> {
    const result = await ingestFolderOnce(path);
    if (result.items.length > 0) {
      setItems((current) => {
        const existingIds = new Set(current.map((item) => item.id));
        const newItems = result.items.filter((item) => !existingIds.has(item.id));
        return newItems.length > 0 ? [...newItems, ...current] : current;
      });
    }
    return result;
  }

  const subtitles: Record<string, string> = {
    Inbox: "Capture screenshots, clipboard text, files, and reminders.",
    Today: "Open todos, scheduled reminders, and high-importance cards.",
    Pending: "Items waiting for OCR, extraction, or AI processing.",
    Search: "Search titles, summaries, tags, todos, reminders, and captured text.",
    Settings: "AI provider, privacy, and local processing controls.",
  };

  return (
    <main className="app-shell">
      <Sidebar activeView={activeView} onChangeView={setActiveView} />
      <section className="main-panel">
        <header className="topbar">
          <div>
            <h1>{activeView}</h1>
            <p>{subtitles[activeView]}</p>
          </div>
        </header>
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        {activeView === "Inbox" && (
          <InboxView
            items={items}
            busy={busy}
            onCaptureText={handleCaptureText}
            onCaptureOcrText={handleCaptureText}
            onImportFiles={handleImportFiles}
            onCaptureError={setError}
            onPreviewReminder={handlePreviewReminder}
          />
        )}
        {activeView === "Today" && (
          <TodayView items={items} onPreviewReminder={handlePreviewReminder} />
        )}
        {activeView === "Pending" && (
          <PendingView
            items={items}
            onRetry={handleRetry}
            onPreviewReminder={handlePreviewReminder}
          />
        )}
        {activeView === "Search" && (
          <SearchView items={items} onPreviewReminder={handlePreviewReminder} />
        )}
        {activeView === "Settings" && <SettingsView onScanWatchFolder={handleScanWatchFolder} />}
      </section>
    </main>
  );
}
