import type { InboxItem, ReminderPreset } from "../lib/types";
import { formatDueLabel } from "../lib/date";
import StatusPill from "./StatusPill";

const reminderPresets: Array<{ label: string; preset: ReminderPreset }> = [
  { label: "Remind in 30 minutes", preset: "thirty-minutes" },
  { label: "Tonight", preset: "tonight" },
  { label: "Tomorrow morning", preset: "tomorrow-morning" },
];

interface ItemCardProps {
  item: InboxItem;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
}

export default function ItemCard({ item, onPreviewReminder }: ItemCardProps) {
  return (
    <article className="item-card">
      <div className="item-card-header">
        <div>
          <h2>{item.title || "Untitled capture"}</h2>
          <p>{item.sourceLabel}</p>
        </div>
        <StatusPill status={item.status} />
      </div>
      <p className="item-summary">{item.summary || item.extractedText || item.originalText}</p>
      <div className="tag-row">
        {item.tags.map((tag) => (
          <span className="tag-chip" style={{ borderColor: tag.color }} key={tag.id}>
            {tag.name}
          </span>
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
            <button
              type="button"
              disabled={!onPreviewReminder}
              key={action.preset}
              onClick={() => onPreviewReminder?.(item, action.preset)}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
