import { FormEvent, useMemo, useState } from "react";
import { useI18n } from "../i18n/useI18n";
import { runAssistantAction } from "../lib/api";
import type { AssistantActionResponse, InboxItem } from "../lib/types";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from "./ui";

interface CommandCenterProps {
  open: boolean;
  items: InboxItem[];
  onClose: () => void;
}

function todaySummary(items: InboxItem[]): string {
  const high = items.filter((item) => item.importance === "high").length;
  const todos = items.flatMap((item) => item.todos.filter((todo) => !todo.completed)).length;
  const reminders = items.flatMap((item) =>
    item.reminders.filter((reminder) => reminder.status === "scheduled"),
  ).length;
  return `High priority: ${high}. Open todos: ${todos}. Scheduled reminders: ${reminders}.`;
}

export default function CommandCenter({ open, items, onClose }: CommandCenterProps) {
  const { t } = useI18n();
  const [command, setCommand] = useState("");
  const [result, setResult] = useState<AssistantActionResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const canRun = command.trim().length > 0 && !busy;
  const localTodaySummary = useMemo(() => todaySummary(items), [items]);

  if (!open) {
    return null;
  }

  async function run(action: string) {
    const text = command.trim();
    if (!text && action !== "summarize_today") {
      return;
    }
    setBusy(true);
    try {
      if (action === "summarize_today") {
        setResult({
          title: t("command.action.today"),
          body: localTodaySummary,
          itemIds: [],
        });
        return;
      }
      const response = await runAssistantAction({ action, text });
      setResult(response);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run("search");
  }

  return (
    <div className="command-backdrop" role="dialog" aria-label={t("command.title")}>
      <Card className="command-center">
        <CardHeader className="item-detail-header">
          <CardTitle>{t("command.title")}</CardTitle>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("detail.close")}
          </Button>
        </CardHeader>
        <CardContent>
          <form className="command-form" onSubmit={handleSubmit}>
            <label className="settings-field">
              {t("command.label")}
              <Textarea
                rows={3}
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                placeholder={t("command.placeholder")}
              />
            </label>
            <div className="command-actions">
              <Button type="button" disabled={!canRun} onClick={() => void run("clean_text")}>
                {t("command.action.clean")}
              </Button>
              <Button type="button" variant="outline" disabled={!canRun} onClick={() => void run("summarize_text")}>
                {t("command.action.summarize")}
              </Button>
              <Button type="submit" variant="outline" disabled={!canRun}>
                {t("command.action.search")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => void run("summarize_today")}>
                {t("command.action.today")}
              </Button>
            </div>
          </form>
          {result ? (
            <section className="command-result" role="status">
              <h3>{result.title}</h3>
              <p>{result.body}</p>
            </section>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
