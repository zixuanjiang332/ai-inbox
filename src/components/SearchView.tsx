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
}: SearchViewProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [importance, setImportance] = useState("all");
  const [todoFilter, setTodoFilter] = useState("all");
  const filteredItems = useMemo(() => {
    const value = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery = value ? searchableText(item).includes(value) : true;
      const matchesImportance = importance === "all" || item.importance === importance;
      const matchesTodos =
        todoFilter === "all" ||
        (todoFilter === "with_todos" && item.todos.length > 0) ||
        (todoFilter === "without_todos" && item.todos.length === 0);
      return matchesQuery && matchesImportance && matchesTodos;
    });
  }, [importance, items, query, todoFilter]);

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
            />
          ))}
        </div>
      ) : (
        <EmptyState title={t("search.emptyTitle")} body={t("search.emptyBody")} />
      )}
    </div>
  );
}
