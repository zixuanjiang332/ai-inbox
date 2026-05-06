import { useMemo, useState } from "react";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";

interface PendingViewProps {
  items: InboxItem[];
  onRetry: (itemId: string) => Promise<void>;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
}

export default function PendingView({ items, onRetry, onPreviewReminder }: PendingViewProps) {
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
      <div className="empty-state">
        <h2>No pending items</h2>
        <p>Items waiting for processing or retry appear here.</p>
      </div>
    );
  }

  return (
    <div className="pending-list">
      {pendingItems.map((item) => {
        const retrying = retryingId === item.id;
        const label = item.status === "failed" ? "Retry processing" : "Process item";

        return (
          <div className="pending-row" key={item.id}>
            <ItemCard item={item} onPreviewReminder={onPreviewReminder} />
            <div className="pending-actions">
              <div className="pending-meta">
                <strong>{item.status === "failed" ? "Processing failed" : "Awaiting processing"}</strong>
                <span>{item.errorMessage || "Raw capture is saved locally."}</span>
              </div>
              <button type="button" disabled={retrying} onClick={() => handleRetry(item.id)}>
                {retrying ? "Processing..." : label}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
