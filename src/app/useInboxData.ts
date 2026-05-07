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
  loadItems: () => Promise<InboxItem[]>;
  upsertItems: (items: InboxItem[]) => void;
  removeItem: (itemId: string) => void;
}

export function useInboxData(initialItems: InboxItem[] = fixtureItems): InboxDataState {
  const [items, setItems] = useState<InboxItem[]>(initialItems);

  const loadItems = useCallback(async () => {
    try {
      const loadedItems = await listHydratedItems();
      setItems(loadedItems);
      return loadedItems;
    } catch {
      setItems(initialItems);
      return initialItems;
    }
  }, [initialItems]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const upsertItems = useCallback((incoming: InboxItem[]) => {
    setItems((current) => upsertInboxItems(current, incoming));
  }, []);

  const removeItem = useCallback((itemId: string) => {
    setItems((current) => current.filter((item) => item.id !== itemId));
  }, []);

  return { items, setItems, loadItems, upsertItems, removeItem };
}
