import type { CreateTextItemRequest, InboxItem, ReminderPreset } from "../lib/types";
import type { ActivityEntry } from "../app/useActivityFeed";
import { useI18n } from "../i18n/useI18n";
import CapturePanel from "./CapturePanel";
import ItemCard from "./ItemCard";
import { HelpCard } from "./ui";

type CaptureTextSource = Omit<CreateTextItemRequest, "text">;

interface InboxViewProps {
  items: InboxItem[];
  busy: boolean;
  onCaptureText: (text: string, source?: CaptureTextSource) => Promise<boolean>;
  onCaptureOcrText?: (
    text: string,
    source?: CaptureTextSource,
  ) => Promise<boolean> | boolean | void;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
  onCaptureError?: (message: string) => void;
  onActivity?: (entry: Omit<ActivityEntry, "id">) => void;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
  onToggleTodo?: (todoId: string, completed: boolean) => Promise<void> | void;
  onOpenItem?: (itemId: string) => void;
  onArchiveItem?: (itemId: string) => Promise<void> | void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  isItemSelected?: (itemId: string) => boolean;
  onToggleSelected?: (itemId: string) => void;
}

export default function InboxView({
  items,
  busy,
  onCaptureText,
  onCaptureOcrText,
  onImportFiles,
  onCaptureError,
  onActivity,
  onPreviewReminder,
  onToggleTodo,
  onOpenItem,
  onArchiveItem,
  onDeleteItem,
  isItemSelected,
  onToggleSelected,
}: InboxViewProps) {
  const { t } = useI18n();

  return (
    <div className="view-stack">
      <HelpCard
        id="inbox-capture"
        title={t("help.inbox.title")}
        body={t("help.inbox.body")}
        actions={[
          t("help.inbox.action1"),
          t("help.inbox.action2"),
          t("help.inbox.action3"),
        ]}
      />
      <CapturePanel
        busy={busy}
        onCaptureText={onCaptureText}
        onCaptureOcrText={onCaptureOcrText}
        onImportFiles={onImportFiles}
        onCaptureError={onCaptureError}
        onActivity={onActivity}
      />
      <div className="card-list">
        {items.map((item) => (
          <ItemCard
            item={item}
            key={item.id}
            onPreviewReminder={onPreviewReminder}
            onToggleTodo={onToggleTodo}
            onOpenItem={onOpenItem}
            onArchiveItem={onArchiveItem}
            onDeleteItem={onDeleteItem}
            selectable={Boolean(onToggleSelected)}
            selected={isItemSelected?.(item.id) ?? false}
            onToggleSelected={onToggleSelected}
          />
        ))}
      </div>
    </div>
  );
}
