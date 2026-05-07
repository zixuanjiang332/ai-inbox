import { useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";
import { Button, EmptyState, HelpCard } from "./ui";

interface PendingViewProps {
  items: InboxItem[];
  onRetry: (itemId: string) => Promise<void>;
  onRetryAll?: () => Promise<unknown> | unknown;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
  onToggleTodo?: (todoId: string, completed: boolean) => Promise<void> | void;
  onOpenItem?: (itemId: string) => void;
  onArchiveItem?: (itemId: string) => Promise<void> | void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  isItemSelected?: (itemId: string) => boolean;
  onToggleSelected?: (itemId: string) => void;
}

export default function PendingView({
  items,
  onRetry,
  onRetryAll,
  onPreviewReminder,
  onToggleTodo,
  onOpenItem,
  onArchiveItem,
  onDeleteItem,
  isItemSelected,
  onToggleSelected,
}: PendingViewProps) {
  const { t } = useI18n();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [retryingAll, setRetryingAll] = useState(false);
  const pendingItems = useMemo(
    () => items.filter((item) => item.status === "pending" || item.status === "failed"),
    [items],
  );

  async function handleRetry(itemId: string) {
    setRetryingId(itemId);
    try {
      await onRetry(itemId);
    } finally {
      setRetryingId(null);
    }
  }

  async function handleRetryAll() {
    if (!onRetryAll) {
      return;
    }
    setRetryingAll(true);
    try {
      await onRetryAll();
    } finally {
      setRetryingAll(false);
    }
  }

  if (pendingItems.length === 0) {
    return (
      <div className="view-stack">
        <HelpCard
          id="pending-processing"
          title={t("help.pending.title")}
          body={t("help.pending.body")}
          actions={[t("help.pending.action1"), t("help.pending.action2")]}
        />
        <EmptyState title={t("pending.emptyTitle")} body={t("pending.emptyBody")} />
      </div>
    );
  }

  return (
    <div className="view-stack">
      <HelpCard
        id="pending-processing"
        title={t("help.pending.title")}
        body={t("help.pending.body")}
        actions={[t("help.pending.action1"), t("help.pending.action2")]}
      />
      <div className="pending-list">
        {onRetryAll ? (
          <div className="pending-actions">
            <div className="pending-meta">
              <strong>{t("pending.bulkTitle")}</strong>
              <span>{t("pending.bulkBody")}</span>
            </div>
            <Button type="button" disabled={retryingAll} onClick={handleRetryAll}>
              {retryingAll ? t("pending.processing") : t("pending.retryAll")}
            </Button>
          </div>
        ) : null}
        {pendingItems.map((item) => {
          const retrying = retryingId === item.id;
          const actionLabel =
            item.status === "failed" ? t("pending.retryProcessing") : t("pending.processItem");
          const statusLabel =
            item.status === "failed" ? t("pending.failed") : t("pending.awaiting");
          const detailLabel = item.errorMessage || t("pending.savedLocally");

          return (
            <div className="pending-row" key={item.id}>
              <ItemCard
                item={item}
                onPreviewReminder={onPreviewReminder}
                onToggleTodo={onToggleTodo}
                onOpenItem={onOpenItem}
                onArchiveItem={onArchiveItem}
                onDeleteItem={onDeleteItem}
                selectable={Boolean(onToggleSelected)}
                selected={isItemSelected?.(item.id) ?? false}
                onToggleSelected={onToggleSelected}
              />
              <div className="pending-actions">
                <div className="pending-meta">
                  <strong>{statusLabel}</strong>
                  <span>{detailLabel}</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={retrying}
                  onClick={() => handleRetry(item.id)}
                >
                  {retrying ? t("pending.processing") : actionLabel}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
