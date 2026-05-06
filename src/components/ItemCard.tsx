import type { InboxItem } from "../lib/types";
import { formatDueLabel } from "../lib/date";
import StatusPill from "./StatusPill";

interface ItemCardProps {
  item: InboxItem;
}

export default function ItemCard({ item }: ItemCardProps) {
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
    </article>
  );
}
