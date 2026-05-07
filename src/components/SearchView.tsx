import { useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, ReminderPreset } from "../lib/types";
import ItemCard from "./ItemCard";
import { Card, EmptyState, HelpCard, Input } from "./ui";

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
  const filteredItems = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) {
      return items;
    }

    return items.filter((item) => searchableText(item).includes(value));
  }, [items, query]);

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
