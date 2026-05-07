import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import type { MessageKey } from "../i18n/messages";
import { Card, CardContent, CardHeader, CardTitle } from "./ui";

const STORAGE_KEY = "ai-inbox.v0.4.checklist";

const checklistItems: Array<{ id: string; label: MessageKey }> = [
  { id: "start-local", label: "checklist.startLocal" },
  { id: "capture", label: "checklist.capture" },
  { id: "find", label: "checklist.find" },
  { id: "command", label: "checklist.command" },
  { id: "provider", label: "checklist.provider" },
  { id: "watch-folder", label: "checklist.watchFolder" },
];

function readCheckedItems() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default function FirstRunChecklist() {
  const { t } = useI18n();
  const [checkedItems, setCheckedItems] = useState<string[]>(() => readCheckedItems());

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedItems));
  }, [checkedItems]);

  function toggleItem(itemId: string, checked: boolean) {
    setCheckedItems((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(itemId);
      } else {
        next.delete(itemId);
      }
      return [...next];
    });
  }

  return (
    <Card className="first-run-checklist">
      <CardHeader className="first-run-header">
        <CardTitle>{t("checklist.title")}</CardTitle>
        <CheckCircle2 aria-hidden="true" focusable="false" size={18} />
      </CardHeader>
      <CardContent>
        <div className="first-run-items">
          {checklistItems.map((item) => (
            <label className="first-run-item" key={item.id}>
              <input
                type="checkbox"
                checked={checkedItems.includes(item.id)}
                onChange={(event) => toggleItem(item.id, event.target.checked)}
              />
              <span>{t(item.label)}</span>
            </label>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
