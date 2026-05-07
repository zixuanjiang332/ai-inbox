import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import { listHydratedItems } from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import type { InboxItem } from "../lib/types";

export function upsertInboxItems(current: InboxItem[], incoming: InboxItem[]): InboxItem[] {
  const incomingIds = new Set(incoming.map((item) => item.id));
  const preserved = current.filter((item) => !incomingIds.has(item.id));
  return [...incoming, ...preserved];
}

export interface InboxDataState {
  items: InboxItem[];
  setItems: Dispatch<SetStateAction<InboxItem[]>>;
  loading: boolean;
  error: string | null;
  loadItems: () => Promise<InboxItem[]>;
  upsertItems: (items: InboxItem[]) => void;
  removeItem: (itemId: string) => void;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function isBrowserPreviewInvokeError(error: unknown): boolean {
  const message = errorMessage(error);
  return (
    message.includes("reading 'invoke'") ||
    message.includes("__TAURI__") ||
    message.includes("Tauri invoke is unavailable")
  );
}

export function useInboxData(initialItems: InboxItem[] = []): InboxDataState {
  const [items, setItems] = useState<InboxItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loadedItems = await listHydratedItems();
      setItems(loadedItems);
      return loadedItems;
    } catch (loadError) {
      if (isBrowserPreviewInvokeError(loadError)) {
        setItems(fixtureItems);
        return fixtureItems;
      }
      setItems([]);
      setError(errorMessage(loadError));
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const upsertItems = useCallback((incoming: InboxItem[]) => {
    setItems((current) => upsertInboxItems(current, incoming));
  }, []);

  const removeItem = useCallback((itemId: string) => {
    setItems((current) => current.filter((item) => item.id !== itemId));
  }, []);

  return { items, setItems, loading, error, loadItems, upsertItems, removeItem };
}
