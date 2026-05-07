import type { InboxItem, ReminderPreset, SourceType } from "../lib/types";
import { formatDueLabel } from "../lib/date";
import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";
import StatusPill from "./StatusPill";
import { Badge, Button } from "./ui";

const reminderPresets: Array<{ labelKey: MessageKey; preset: ReminderPreset }> = [
  { labelKey: "item.reminder.thirtyMinutes", preset: "thirty-minutes" },
  { labelKey: "item.reminder.tonight", preset: "tonight" },
  { labelKey: "item.reminder.tomorrowMorning", preset: "tomorrow-morning" },
];

const sourceLabelKeys: Partial<Record<SourceType, MessageKey>> = {
  clipboard: "item.source.clipboard",
  image: "item.source.image",
  manual_text: "item.source.manual",
  notification_text: "item.source.notification",
  screenshot: "item.source.screenshot",
  watched_folder: "item.source.watchedFolder",
};

type PreviewReminderHandler = (
  item: InboxItem,
  preset: ReminderPreset,
) => Promise<void> | void;

interface ItemCardProps {
  item: InboxItem;
  onPreviewReminder?: PreviewReminderHandler;
  onToggleTodo?: (todoId: string, completed: boolean) => Promise<void> | void;
  onOpenItem?: (itemId: string) => void;
  onArchiveItem?: (itemId: string) => Promise<void> | void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelected?: (itemId: string) => void;
}

function hasCatch(value: unknown): value is Promise<void> {
  return Boolean(value) && typeof (value as Promise<void>).catch === "function";
}

export function invokePreviewReminder(
  onPreviewReminder: PreviewReminderHandler | undefined,
  item: InboxItem,
  preset: ReminderPreset,
): void {
  if (!onPreviewReminder) {
    return;
  }

  try {
    const result = onPreviewReminder(item, preset);
    if (hasCatch(result)) {
      void result.catch(() => undefined);
    }
  } catch {
    // Parent handlers own user-facing error state; this guard prevents unhandled direct-call errors.
  }
}

export default function ItemCard({
  item,
  onPreviewReminder,
  onToggleTodo,
  onOpenItem,
  onArchiveItem,
  onDeleteItem,
  selectable = false,
  selected = false,
  onToggleSelected,
}: ItemCardProps) {
  const { t } = useI18n();
  const sourceLabelKey = sourceLabelKeys[item.sourceType];
  const sourceLabel = sourceLabelKey ? t(sourceLabelKey) : item.sourceLabel;
  const displayTitle = item.title || t("item.untitled");

  return (
    <article className={selected ? "item-card item-card-selected" : "item-card"}>
      <div className="item-card-header">
        <div className="item-card-title-row">
          {selectable ? (
            <input
              type="checkbox"
              className="item-select-checkbox"
              checked={selected}
              aria-label={t("selection.selectItem", { title: displayTitle })}
              onChange={() => onToggleSelected?.(item.id)}
            />
          ) : null}
          <div>
            <h2>{displayTitle}</h2>
            <p>{sourceLabel}</p>
          </div>
        </div>
        <StatusPill status={item.status} />
      </div>
      <p className="item-summary">{item.summary || item.extractedText || item.originalText}</p>
      <div className="tag-row">
        {item.tags.map((tag) => (
          <Badge className="tag-chip" style={{ borderColor: tag.color }} key={tag.id}>
            {tag.name}
          </Badge>
        ))}
      </div>
      {item.todos.length > 0 && (
        <div className="todo-list">
          {item.todos.map((todo) => (
            <label key={todo.id}>
              <input
                type="checkbox"
                checked={todo.completed}
                readOnly={!onToggleTodo}
                onChange={(event) => onToggleTodo?.(todo.id, event.target.checked)}
              />
              <span>{todo.text}</span>
              <small>{todo.dueAt ? formatDueLabel(todo.dueAt) : t("item.noReminder")}</small>
            </label>
          ))}
        </div>
      )}
      <div className="item-actions">
        {onOpenItem ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenItem(item.id)}>
            {t("item.action.details")}
          </Button>
        ) : null}
        {onArchiveItem ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onArchiveItem(item.id)}>
            {t("item.action.archive")}
          </Button>
        ) : null}
        {onDeleteItem ? (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => onDeleteItem(item.id)}
          >
            {t("item.action.delete")}
          </Button>
        ) : null}
      </div>
      {item.reminders.length > 0 && (
        <div className="reminder-actions" aria-label={t("item.reminder.actionsLabel")}>
          {reminderPresets.map((action) => (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!onPreviewReminder}
              key={action.preset}
              onClick={() => invokePreviewReminder(onPreviewReminder, item, action.preset)}
            >
              {t(action.labelKey)}
            </Button>
          ))}
        </div>
      )}
    </article>
  );
}
