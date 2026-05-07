import { useMemo } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";
import { EmptyState, HelpCard } from "./ui";

interface TodayViewProps {
  items: InboxItem[];
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
  onToggleTodo?: (todoId: string, completed: boolean) => Promise<void> | void;
  onOpenItem?: (itemId: string) => void;
  onArchiveItem?: (itemId: string) => Promise<void> | void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  isItemSelected?: (itemId: string) => boolean;
  onToggleSelected?: (itemId: string) => void;
}

export default function TodayView({
  items,
  onPreviewReminder,
  onToggleTodo,
  onOpenItem,
  onArchiveItem,
  onDeleteItem,
  isItemSelected,
  onToggleSelected,
}: TodayViewProps) {
  const { t } = useI18n();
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
      <HelpCard
        id="today-focus"
        title={t("help.today.title")}
        body={t("help.today.body")}
        actions={[t("help.today.action1"), t("help.today.action2")]}
      />
      <section className="summary-band" aria-label={t("today.summaryLabel")}>
        <div className="summary-stat">
          <strong>{openTodos.length}</strong>
          <span>{t("today.openTodos")}</span>
        </div>
        <div className="summary-stat">
          <strong>{scheduledReminders.length}</strong>
          <span>{t("today.scheduledReminders")}</span>
        </div>
        <div className="summary-stat">
          <strong>{highImportanceItems.length}</strong>
          <span>{t("today.highImportance")}</span>
        </div>
      </section>

      {focusItems.length > 0 ? (
        <div className="card-list">
          {focusItems.map((item) => (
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
      ) : (
        <EmptyState title={t("today.emptyTitle")} body={t("today.emptyBody")} />
      )}
    </div>
  );
}
