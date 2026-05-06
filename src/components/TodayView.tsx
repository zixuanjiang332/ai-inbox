import { useMemo } from "react";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";

interface TodayViewProps {
  items: InboxItem[];
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
}

export default function TodayView({ items, onPreviewReminder }: TodayViewProps) {
  const openTodos = useMemo(
    () => items.flatMap((item) => item.todos.filter((todo) => !todo.completed)),
    [items],
  );
  const scheduledReminders = useMemo(
    () =>
      items.flatMap((item) =>
        item.reminders.filter((reminder) => reminder.status === "scheduled"),
      ),
    [items],
  );
  const highImportanceItems = useMemo(
    () => items.filter((item) => item.importance === "high"),
    [items],
  );
  const focusItems = useMemo(
    () =>
      items.filter(
        (item) =>
          item.importance === "high" ||
          item.todos.some((todo) => !todo.completed) ||
          item.reminders.some((reminder) => reminder.status === "scheduled"),
      ),
    [items],
  );

  return (
    <div className="view-stack">
      <section className="summary-band" aria-label="Today summary">
        <div className="summary-stat">
          <strong>{openTodos.length}</strong>
          <span>Open todos</span>
        </div>
        <div className="summary-stat">
          <strong>{scheduledReminders.length}</strong>
          <span>Scheduled reminders</span>
        </div>
        <div className="summary-stat">
          <strong>{highImportanceItems.length}</strong>
          <span>High-importance items</span>
        </div>
      </section>

      {focusItems.length > 0 ? (
        <div className="card-list">
          {focusItems.map((item) => (
            <ItemCard item={item} key={item.id} onPreviewReminder={onPreviewReminder} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No focus items</h2>
          <p>Open todos, scheduled reminders, and high-importance items appear here.</p>
        </div>
      )}
    </div>
  );
}
