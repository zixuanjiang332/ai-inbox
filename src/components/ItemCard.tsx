import type { InboxItem, ReminderPreset } from "../lib/types";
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

type PreviewReminderHandler = (
  item: InboxItem,
  preset: ReminderPreset,
) => Promise<void> | void;

interface ItemCardProps {
  item: InboxItem;
  onPreviewReminder?: PreviewReminderHandler;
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

export default function ItemCard({ item, onPreviewReminder }: ItemCardProps) {
  const { t } = useI18n();

  return (
    <article className="item-card">
      <div className="item-card-header">
        <div>
          <h2>{item.title || t("item.untitled")}</h2>
          <p>{item.sourceLabel}</p>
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
              <input type="checkbox" checked={todo.completed} readOnly />
              <span>{todo.text}</span>
              <small>{formatDueLabel(todo.dueAt)}</small>
            </label>
          ))}
        </div>
      )}
      {item.reminders.length > 0 && (
        <div className="reminder-actions" aria-label="Reminder previews">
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
