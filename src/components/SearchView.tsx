import { useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";
import { Card, EmptyState, HelpCard, Input, Select } from "./ui";

interface SearchViewProps {
  items: InboxItem[];
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
  onToggleTodo?: (todoId: string, completed: boolean) => Promise<void> | void;
  onOpenItem?: (itemId: string) => void;
  onArchiveItem?: (itemId: string) => Promise<void> | void;
  onDeleteItem?: (itemId: string) => Promise<void> | void;
  isItemSelected?: (itemId: string) => boolean;
  onToggleSelected?: (itemId: string) => void;
}

function searchableText(item: InboxItem): string {
  return [
    item.title,
    item.summary,
    item.extractedText,
    item.originalText,
    item.sourceLabel,
    item.filePath ?? "",
    ...item.tags.map((tag) => tag.name),
    ...item.todos.flatMap((todo) => [todo.text, todo.dueAt ?? ""]),
    ...item.reminders.flatMap((reminder) => [reminder.text, reminder.remindAt, reminder.status]),
  ]
    .join(" ")
    .toLowerCase();
}

export default function SearchView({
  items,
  onPreviewReminder,
  onToggleTodo,
  onOpenItem,
  onArchiveItem,
  onDeleteItem,
  isItemSelected,
  onToggleSelected,
}: SearchViewProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [source, setSource] = useState("all");
  const [importance, setImportance] = useState("all");
  const [todoFilter, setTodoFilter] = useState("all");
  const [reminderFilter, setReminderFilter] = useState("all");
  const filteredItems = useMemo(() => {
    const value = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery = value ? searchableText(item).includes(value) : true;
      const matchesStatus = status === "all" || item.status === status;
      const matchesSource = source === "all" || item.sourceType === source;
      const matchesImportance = importance === "all" || item.importance === importance;
      const matchesTodos =
        todoFilter === "all" ||
        (todoFilter === "with_todos" && item.todos.length > 0) ||
        (todoFilter === "without_todos" && item.todos.length === 0);
      const matchesReminders =
        reminderFilter === "all" ||
        (reminderFilter === "with_reminders" && item.reminders.length > 0) ||
        (reminderFilter === "without_reminders" && item.reminders.length === 0);
      return (
        matchesQuery &&
        matchesStatus &&
        matchesSource &&
        matchesImportance &&
        matchesTodos &&
        matchesReminders
      );
    });
  }, [importance, items, query, reminderFilter, source, status, todoFilter]);

  return (
    <div className="view-stack">
      <HelpCard
        id="search-scope"
        title={t("help.search.title")}
        body={t("help.search.body")}
        actions={[t("help.search.action1"), t("help.search.action2")]}
      />
      <Card className="search-panel">
        <label htmlFor="search-inbox">{t("search.label")}</label>
        <Input
          id="search-inbox"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("search.placeholder")}
        />
        <span>{t("search.matches", { count: filteredItems.length })}</span>
      </Card>
      <Card className="search-filter-panel">
        <label>
          {t("search.filter.status")}
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">{t("search.filter.all")}</option>
            <option value="processed">{t("status.processed")}</option>
            <option value="pending">{t("status.pending")}</option>
            <option value="processing">{t("status.processing")}</option>
            <option value="failed">{t("status.failed")}</option>
          </Select>
        </label>
        <label>
          {t("search.filter.source")}
          <Select value={source} onChange={(event) => setSource(event.target.value)}>
            <option value="all">{t("search.filter.all")}</option>
            <option value="clipboard">{t("item.source.clipboard")}</option>
            <option value="manual_text">{t("item.source.manual")}</option>
            <option value="file">{t("item.source.file")}</option>
            <option value="image">{t("item.source.image")}</option>
            <option value="screenshot">{t("item.source.screenshot")}</option>
            <option value="watched_folder">{t("item.source.watchedFolder")}</option>
            <option value="notification_text">{t("item.source.notification")}</option>
          </Select>
        </label>
        <label>
          {t("search.filter.importance")}
          <Select value={importance} onChange={(event) => setImportance(event.target.value)}>
            <option value="all">{t("search.filter.all")}</option>
            <option value="high">{t("search.filter.high")}</option>
            <option value="normal">{t("search.filter.normal")}</option>
            <option value="low">{t("search.filter.low")}</option>
          </Select>
        </label>
        <label>
          {t("search.filter.todos")}
          <Select value={todoFilter} onChange={(event) => setTodoFilter(event.target.value)}>
            <option value="all">{t("search.filter.all")}</option>
            <option value="with_todos">{t("search.filter.withTodos")}</option>
            <option value="without_todos">{t("search.filter.withoutTodos")}</option>
          </Select>
        </label>
        <label>
          {t("search.filter.reminders")}
          <Select
            value={reminderFilter}
            onChange={(event) => setReminderFilter(event.target.value)}
          >
            <option value="all">{t("search.filter.all")}</option>
            <option value="with_reminders">{t("search.filter.withReminders")}</option>
            <option value="without_reminders">{t("search.filter.withoutReminders")}</option>
          </Select>
        </label>
      </Card>

      {filteredItems.length > 0 ? (
        <div className="card-list">
          {filteredItems.map((item) => (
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
        <EmptyState title={t("search.emptyTitle")} body={t("search.emptyBody")} />
      )}
    </div>
  );
}
