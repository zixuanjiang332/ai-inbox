import { useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";
import { Button, EmptyState, HelpCard } from "./ui";

interface PendingViewProps {
  items: InboxItem[];
  onRetry: (itemId: string) => Promise<void>;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
}

export default function PendingView({ items, onRetry, onPreviewReminder }: PendingViewProps) {
  const { t } = useI18n();
  const [retryingId, setRetryingId] = useState<string | null>(null);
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
        {pendingItems.map((item) => {
          const retrying = retryingId === item.id;
          const actionLabel =
            item.status === "failed" ? t("pending.retryProcessing") : t("pending.processItem");
          const statusLabel =
            item.status === "failed" ? t("pending.failed") : t("pending.awaiting");
          const detailLabel = item.errorMessage || t("pending.savedLocally");

          return (
            <div className="pending-row" key={item.id}>
              <ItemCard item={item} onPreviewReminder={onPreviewReminder} />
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
