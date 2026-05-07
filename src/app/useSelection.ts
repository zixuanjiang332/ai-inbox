import { useCallback, useMemo, useState } from "react";

export function useSelection() {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const isSelected = useCallback(
    (itemId: string) => selectedSet.has(itemId),
    [selectedSet],
  );

  const toggleSelected = useCallback((itemId: string) => {
    setSelectedIds((current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId],
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const selectMany = useCallback((itemIds: string[]) => {
    setSelectedIds((current) => Array.from(new Set([...current, ...itemIds])));
  }, []);

  return {
    selectedIds,
    selectedCount: selectedIds.length,
    isSelected,
    toggleSelected,
    clearSelection,
    selectMany,
  };
}
