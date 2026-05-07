import { useEffect, useState } from "react";
import { useInboxData } from "./app/useInboxData";
import { useProcessingQueue } from "./app/useProcessingQueue";
import { useReminderLoop } from "./app/useReminderLoop";
import { useSelection } from "./app/useSelection";
import InboxView from "./components/InboxView";
import PendingView from "./components/PendingView";
import SearchView from "./components/SearchView";
import SettingsView from "./components/SettingsView";
import Sidebar from "./components/Sidebar";
import TodayView from "./components/TodayView";
import ItemDetailPanel from "./components/ItemDetailPanel";
import CommandCenter from "./components/CommandCenter";
import SelectionBar from "./components/SelectionBar";
import ToastHost from "./components/ToastHost";
import { Alert } from "./components/ui";
import type { MessageKey } from "./i18n/messages";
import { useI18n } from "./i18n/useI18n";
import {
  createFileItem,
  createTextItem,
  archiveItem,
  deleteItem,
  ingestFolderOnce,
  previewNotification,
  updateItem,
  updateTodo,
} from "./lib/api";
import type {
  CreateTextItemRequest,
  FolderIngestResult,
  InboxItem,
  ReminderPreset,
} from "./lib/types";

export type ViewId = "inbox" | "today" | "pending" | "search" | "settings";

const viewOrder: ViewId[] = ["inbox", "today", "pending", "search", "settings"];

const viewLabelKeys: Record<ViewId, MessageKey> = {
  inbox: "app.view.inbox",
  today: "app.view.today",
  pending: "app.view.pending",
  search: "app.view.search",
  settings: "app.view.settings",
};

const viewSubtitleKeys: Record<ViewId, MessageKey> = {
  inbox: "app.subtitle.inbox",
  today: "app.subtitle.today",
  pending: "app.subtitle.pending",
  search: "app.subtitle.search",
  settings: "app.subtitle.settings",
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
  const { t } = useI18n();
  const [activeView, setActiveView] = useState<ViewId>("inbox");
  const { items, setItems, error: loadError } = useInboxData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [queuedProcessingIds, setQueuedProcessingIds] = useState<Set<string>>(() => new Set());
  const selection = useSelection();
  const { processItems, retryFailed } = useProcessingQueue({ setItems, setError });
  useReminderLoop({ enabled: true, setError });

  function reminderPresetLabel(preset: ReminderPreset) {
    const labels: Record<ReminderPreset, MessageKey> = {
      "thirty-minutes": "item.reminder.thirtyMinutes",
      tonight: "item.reminder.tonight",
      "tomorrow-morning": "item.reminder.tomorrowMorning",
    };

    return t(labels[preset]);
  }

  useEffect(() => {
    const pendingItems = items.filter(
      (item) =>
        (item.status === "pending" || item.status === "failed") &&
        !queuedProcessingIds.has(item.id),
    );
    if (pendingItems.length === 0) {
      return;
    }
    setQueuedProcessingIds((current) => {
      const next = new Set(current);
      pendingItems.forEach((item) => next.add(item.id));
      return next;
    });
    void processItems(pendingItems);
  }, [items, processItems, queuedProcessingIds]);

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
      setNotice(t("toast.captureSaved"));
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
    const item = items.find((item) => item.id === itemId);
    if (item) {
      await processItems([item]);
    }
  }

  async function handlePreviewReminder(item: InboxItem, preset: ReminderPreset) {
    setError(null);
    try {
      await previewNotification(
        `AI Inbox: ${reminderPresetLabel(preset)}`,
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
        setNotice(
          importedItems.length === 1
            ? t("toast.importedOne")
            : t("toast.imported", { count: importedItems.length }),
        );
      }
      const failedCount = results.length - importedItems.length;
      if (failedCount > 0) {
        setError(
          failedCount === 1
            ? t("capture.errorImportFailedOne")
            : t("capture.errorImportFailed", { count: failedCount }),
        );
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

  async function handleUpdateItem(input: {
    itemId: string;
    title?: string;
    summary?: string;
  }) {
    setError(null);
    try {
      const updated = await updateItem(input);
      setItems((current) =>
        current.map((item) => (item.id === updated.id ? mergeRetryResult(item, updated) : item)),
      );
    } catch (updateError) {
      setError(errorMessage(updateError));
    }
  }

  async function handleToggleTodo(todoId: string, completed: boolean) {
    setError(null);
    try {
      const updatedTodo = await updateTodo(todoId, completed);
      setItems((current) =>
        current.map((item) =>
          item.id === updatedTodo.itemId
            ? {
                ...item,
                todos: item.todos.map((todo) =>
                  todo.id === updatedTodo.id ? updatedTodo : todo,
                ),
              }
            : item,
        ),
      );
    } catch (todoError) {
      setError(errorMessage(todoError));
    }
  }

  async function handleArchiveItem(itemId: string) {
    setError(null);
    try {
      await archiveItem(itemId);
      setItems((current) => current.filter((item) => item.id !== itemId));
      selection.clearSelection();
      setNotice(t("toast.archived"));
      if (selectedItemId === itemId) {
        setSelectedItemId(null);
      }
    } catch (archiveError) {
      setError(errorMessage(archiveError));
    }
  }

  async function handleDeleteItem(itemId: string) {
    setError(null);
    try {
      await deleteItem(itemId);
      setItems((current) => current.filter((item) => item.id !== itemId));
      selection.clearSelection();
      setNotice(t("toast.deleted"));
      if (selectedItemId === itemId) {
        setSelectedItemId(null);
      }
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    }
  }

  const activeViewLabel = t(viewLabelKeys[activeView]);
  const activeViewSubtitle = t(viewSubtitleKeys[activeView]);
  const selectedItem = items.find((item) => item.id === selectedItemId) ?? null;
  const visibleError = error ?? loadError;
  const failedSelectedCount = items.filter(
    (item) => selection.selectedIds.includes(item.id) && item.status === "failed",
  ).length;
  const itemActionProps = {
    onToggleTodo: handleToggleTodo,
    onOpenItem: setSelectedItemId,
    onArchiveItem: handleArchiveItem,
    onDeleteItem: handleDeleteItem,
    isItemSelected: selection.isSelected,
    onToggleSelected: selection.toggleSelected,
  };

  async function handleArchiveSelected() {
    const ids = [...selection.selectedIds];
    for (const itemId of ids) {
      await handleArchiveItem(itemId);
    }
    selection.clearSelection();
  }

  async function handleRetrySelectedFailed() {
    const failedItems = items.filter(
      (item) => selection.selectedIds.includes(item.id) && item.status === "failed",
    );
    if (failedItems.length > 0) {
      await processItems(failedItems);
    }
  }

  return (
    <main className="app-shell">
      <Sidebar views={viewOrder} activeView={activeView} onChangeView={setActiveView} />
      <section className="main-panel">
        <header className="topbar">
          <div>
            <h1>{activeViewLabel}</h1>
            <p>{activeViewSubtitle}</p>
          </div>
          <button className="command-button" type="button" onClick={() => setCommandOpen(true)}>
            {t("command.open")}
          </button>
        </header>
        {visibleError && (
          <Alert className="error-banner" variant="error">
            {visibleError}
          </Alert>
        )}
        <SelectionBar
          selectedCount={selection.selectedCount}
          failedSelectedCount={failedSelectedCount}
          onClear={selection.clearSelection}
          onRunCommand={() => setCommandOpen(true)}
          onArchiveSelected={handleArchiveSelected}
          onRetrySelectedFailed={handleRetrySelectedFailed}
        />
        {activeView === "inbox" && (
          <InboxView
            items={items}
            busy={busy}
            onCaptureText={handleCaptureText}
            onCaptureOcrText={handleCaptureText}
            onImportFiles={handleImportFiles}
            onCaptureError={setError}
            onPreviewReminder={handlePreviewReminder}
            {...itemActionProps}
          />
        )}
        {activeView === "today" && (
          <TodayView
            items={items}
            onPreviewReminder={handlePreviewReminder}
            {...itemActionProps}
          />
        )}
        {activeView === "pending" && (
          <PendingView
            items={items}
            onRetry={handleRetry}
            onRetryAll={retryFailed}
            onPreviewReminder={handlePreviewReminder}
            {...itemActionProps}
          />
        )}
        {activeView === "search" && (
          <SearchView
            items={items}
            onPreviewReminder={handlePreviewReminder}
            {...itemActionProps}
          />
        )}
        {activeView === "settings" && <SettingsView onScanWatchFolder={handleScanWatchFolder} />}
        <ItemDetailPanel
          item={selectedItem}
          onClose={() => setSelectedItemId(null)}
          onSave={handleUpdateItem}
          onToggleTodo={handleToggleTodo}
          onArchive={handleArchiveItem}
          onDelete={handleDeleteItem}
        />
        <CommandCenter
          open={commandOpen}
          items={items}
          selectedItemIds={selection.selectedIds}
          onClose={() => setCommandOpen(false)}
        />
        <ToastHost message={notice} />
      </section>
    </main>
  );
}
