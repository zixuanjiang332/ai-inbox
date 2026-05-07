import { Dispatch, SetStateAction, useCallback } from "react";
import { processHydratedItem, retryFailedItems } from "../lib/api";
import type { InboxItem } from "../lib/types";

interface ProcessingQueueOptions {
  setItems: Dispatch<SetStateAction<InboxItem[]>>;
  setError: (message: string | null) => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function mergeProcessedItem(current: InboxItem[], updated: InboxItem): InboxItem[] {
  return current.map((item) =>
    item.id === updated.id
      ? {
          ...item,
          ...updated,
          tags: updated.tags.length > 0 ? updated.tags : item.tags,
          todos: updated.todos.length > 0 ? updated.todos : item.todos,
          reminders: updated.reminders.length > 0 ? updated.reminders : item.reminders,
        }
      : item,
  );
}

export function useProcessingQueue({ setItems, setError }: ProcessingQueueOptions) {
  const processItems = useCallback(
    async (items: InboxItem[]) => {
      for (const item of items) {
        if (item.status !== "pending" && item.status !== "failed") {
          continue;
        }
        try {
          const updated = await processHydratedItem(item.id);
          if (!updated) {
            continue;
          }
          setItems((current) => mergeProcessedItem(current, updated));
        } catch (error) {
          setError(errorMessage(error));
        }
      }
    },
    [setError, setItems],
  );

  const retryFailed = useCallback(async () => {
    setError(null);
    try {
      const result = await retryFailedItems();
      if (result.items.length > 0) {
        setItems((current) =>
          result.items.reduce((next, item) => mergeProcessedItem(next, item), current),
        );
      }
      if (result.failedCount > 0) {
        setError(`${result.failedCount} items still failed to process.`);
      }
      return result;
    } catch (error) {
      setError(errorMessage(error));
      return null;
    }
  }, [setError, setItems]);

  return { processItems, retryFailed };
}
