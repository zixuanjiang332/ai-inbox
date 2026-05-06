import { useMemo, useState } from "react";
import type { InboxItem } from "../lib/types";
import ItemCard from "./ItemCard";

interface SearchViewProps {
  items: InboxItem[];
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

export default function SearchView({ items }: SearchViewProps) {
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
      <div className="search-panel">
        <label htmlFor="search-inbox">Search inbox</label>
        <input
          id="search-inbox"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Title, summary, tags, todos"
        />
        <span>{filteredItems.length} matches</span>
      </div>

      {filteredItems.length > 0 ? (
        <div className="card-list">
          {filteredItems.map((item) => (
            <ItemCard item={item} key={item.id} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>No matches</h2>
          <p>Try another title, summary, source, tag, todo, or reminder.</p>
        </div>
      )}
    </div>
  );
}
