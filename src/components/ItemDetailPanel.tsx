import { FormEvent, useEffect, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import type { InboxItem, UpdateItemInput } from "../lib/types";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea, Input } from "./ui";
import StatusPill from "./StatusPill";
import { formatDueLabel } from "../lib/date";
import ImportMetadataPanel from "./ImportMetadataPanel";

interface ItemDetailPanelProps {
  item: InboxItem | null;
  onClose: () => void;
  onSave: (input: UpdateItemInput) => Promise<void> | void;
  onToggleTodo: (todoId: string, completed: boolean) => Promise<void> | void;
  onArchive: (itemId: string) => Promise<void> | void;
  onDelete: (itemId: string) => Promise<void> | void;
}

export default function ItemDetailPanel({
  item,
  onClose,
  onSave,
  onToggleTodo,
  onArchive,
  onDelete,
}: ItemDetailPanelProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState(item?.title ?? "");
  const [summary, setSummary] = useState(item?.summary ?? "");

  useEffect(() => {
    setTitle(item?.title ?? "");
    setSummary(item?.summary ?? "");
  }, [item]);

  if (!item) {
    return null;
  }
  const activeItem = item;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSave({ itemId: activeItem.id, title, summary });
  }

  return (
    <aside className="item-detail-panel" aria-label={t("detail.title")}>
      <Card className="item-detail-card">
        <CardHeader className="item-detail-header">
          <CardTitle>{t("detail.title")}</CardTitle>
          <StatusPill status={activeItem.status} />
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("detail.close")}
          </Button>
        </CardHeader>
        <CardContent>
          <form className="item-detail-form" onSubmit={handleSubmit}>
            <label className="settings-field">
              {t("detail.field.title")}
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="settings-field">
              {t("detail.field.summary")}
              <Textarea
                rows={3}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
              />
            </label>
            <Button type="submit">{t("detail.save")}</Button>
          </form>

          <section className="item-detail-section">
            <h3>{t("detail.todos")}</h3>
            {activeItem.todos.length > 0 ? (
              <div className="todo-list">
                {activeItem.todos.map((todo) => (
                  <label key={todo.id}>
                    <input
                      type="checkbox"
                      checked={todo.completed}
                      onChange={(event) => onToggleTodo(todo.id, event.target.checked)}
                    />
                    <span>{todo.text}</span>
                    <small>{todo.dueAt ? formatDueLabel(todo.dueAt) : t("item.noReminder")}</small>
                  </label>
                ))}
              </div>
            ) : (
              <p>{t("detail.none")}</p>
            )}
          </section>

          <section className="item-detail-section">
            <h3>{t("detail.original")}</h3>
            <pre>{activeItem.originalText || activeItem.extractedText}</pre>
          </section>

          <section className="item-detail-section">
            <h3>{t("detail.metadata")}</h3>
            <p>{activeItem.sourceLabel}</p>
            {activeItem.filePath ? <p>{activeItem.filePath}</p> : null}
            <ImportMetadataPanel item={activeItem} />
          </section>

          <div className="item-detail-danger">
            <Button type="button" variant="outline" onClick={() => onArchive(activeItem.id)}>
              {t("item.action.archive")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => onDelete(activeItem.id)}>
              {t("item.action.delete")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </aside>
  );
}
