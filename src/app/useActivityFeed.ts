import { useCallback, useState } from "react";

export type ActivityEntry = {
  id: string;
  kind: "capture" | "import" | "ocr" | "processing" | "provider" | "watch";
  status: "queued" | "running" | "success" | "failed" | "skipped";
  title: string;
  detail?: string;
  itemId?: string;
};

type ActivityInput = Omit<ActivityEntry, "id"> & { id?: string };

const MAX_ACTIVITY_ENTRIES = 12;

function createActivityId(kind: ActivityEntry["kind"]) {
  return `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useActivityFeed() {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);

  const addActivity = useCallback((entry: ActivityInput) => {
    setEntries((current) => [
      {
        ...entry,
        id: entry.id ?? createActivityId(entry.kind),
      },
      ...current,
    ].slice(0, MAX_ACTIVITY_ENTRIES));
  }, []);

  return { entries, addActivity };
}
