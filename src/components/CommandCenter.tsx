import { FormEvent, useEffect, useMemo, useState } from "react";
import { useCommandActions } from "../app/useCommandActions";
import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";
import type {
  AssistantActionKind,
  AssistantActionProposal,
  AssistantActionScopeKind,
  InboxItem,
} from "../lib/types";
import CommandResultCard from "./CommandResultCard";
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Tabs, Textarea } from "./ui";

type CommandMode = "ask" | "transform" | "find" | "batch" | "today";

interface CommandCenterProps {
  open: boolean;
  items: InboxItem[];
  selectedItemIds?: string[];
  onClose: () => void;
}

const modeActions: Record<CommandMode, AssistantActionKind[]> = {
  ask: ["summarize_text", "clean_text", "rewrite_text", "translate_zh", "translate_en"],
  transform: ["extract_todos", "extract_reminders", "apply_tags", "summarize_items"],
  find: ["search"],
  batch: ["summarize_items", "archive_items", "retry_items"],
  today: ["summarize_today"],
};

const actionModes: Record<AssistantActionKind, CommandMode> = {
  clean_text: "ask",
  summarize_text: "ask",
  rewrite_text: "ask",
  translate_zh: "ask",
  translate_en: "ask",
  extract_todos: "transform",
  extract_reminders: "transform",
  search: "find",
  summarize_today: "today",
  summarize_items: "batch",
  apply_tags: "transform",
  archive_items: "batch",
  retry_items: "batch",
};

function todaySummary(items: InboxItem[]): string {
  const high = items.filter((item) => item.importance === "high").length;
  const todos = items.flatMap((item) => item.todos.filter((todo) => !todo.completed)).length;
  const reminders = items.flatMap((item) =>
    item.reminders.filter((reminder) => reminder.status === "scheduled"),
  ).length;
  return `High priority: ${high}. Open todos: ${todos}. Scheduled reminders: ${reminders}.`;
}

export default function CommandCenter({
  open,
  items,
  selectedItemIds = [],
  onClose,
}: CommandCenterProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<CommandMode>("ask");
  const [actionKind, setActionKind] = useState<AssistantActionKind>("clean_text");
  const [command, setCommand] = useState("");
  const [scopeKind, setScopeKind] = useState<AssistantActionScopeKind>(
    selectedItemIds.length > 0 ? "selected_items" : "typed_input",
  );
  const {
    busy,
    result,
    error,
    savedActions,
    history,
    runAction,
    applyProposal,
  } = useCommandActions({ enabled: open });
  const localTodaySummary = useMemo(() => todaySummary(items), [items]);

  useEffect(() => {
    if (open && selectedItemIds.length > 0) {
      setScopeKind("selected_items");
    }
  }, [open, selectedItemIds.length]);

  if (!open) {
    return null;
  }

  const modeOptions = [
    { value: "ask", label: t("command.mode.ask") },
    { value: "transform", label: t("command.mode.transform") },
    { value: "find", label: t("command.mode.find") },
    { value: "batch", label: t("command.mode.batch") },
    { value: "today", label: t("command.mode.today") },
  ] as const;
  const availableActions = modeActions[mode];
  const selectedItems = items.filter((item) => selectedItemIds.includes(item.id));
  const canRun =
    !busy &&
    (scopeKind === "typed_input" || scopeKind === "clipboard"
      ? command.trim().length > 0
      : scopeKind !== "selected_items" || selectedItemIds.length > 0);

  function handleModeChange(value: CommandMode) {
    setMode(value);
    setActionKind(modeActions[value][0]);
    if (value === "today") {
      setScopeKind("today");
    } else if (value === "batch" && selectedItemIds.length > 0) {
      setScopeKind("selected_items");
    }
  }

  async function run(kind: AssistantActionKind = actionKind) {
    if (!canRun && kind !== "summarize_today") {
      return;
    }
    if (kind === "summarize_today" && scopeKind === "today") {
      await runAction({
        actionKind: kind,
        scope: {
          kind: "today",
          itemIds: [],
          text: localTodaySummary,
        },
      });
      return;
    }
    await runAction({
      actionKind: kind,
      scope: {
        kind: scopeKind,
        text: command.trim(),
        query: kind === "search" ? command.trim() : undefined,
        itemIds: scopeKind === "selected_items" ? selectedItemIds : [],
      },
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(actionKind);
  }

  function handleSavedAction(actionId: string) {
    const savedAction = savedActions.find((action) => action.id === actionId);
    if (!savedAction) {
      return;
    }
    const savedKind = savedAction.actionKind as AssistantActionKind;
    setActionKind(savedKind);
    setMode(actionModes[savedKind] ?? "ask");
    setCommand(savedAction.promptTemplate);
    setScopeKind(savedAction.defaultScope as AssistantActionScopeKind);
  }

  function handleApplyProposal(proposal: AssistantActionProposal, confirmed: boolean) {
    return applyProposal({
      kind: proposal.kind,
      payloadJson: proposal.payloadJson,
      confirmed,
    });
  }

  return (
    <div className="command-backdrop" role="dialog" aria-label={t("command.title")}>
      <Card className="command-center">
        <CardHeader className="item-detail-header">
          <CardTitle>{t("command.title")}</CardTitle>
          <Badge variant={result?.providerUsed ? "success" : "muted"}>
            {result?.providerUsed ? t("command.provider") : t("command.local")}
          </Badge>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t("detail.close")}
          </Button>
        </CardHeader>
        <CardContent>
          <Tabs
            label={t("command.modes")}
            name="command-mode"
            options={modeOptions}
            value={mode}
            onChange={handleModeChange}
          />
          <form className="command-form" onSubmit={handleSubmit}>
            <div className="command-grid">
              <label className="settings-field">
                {t("command.scope")}
                <Select
                  value={scopeKind}
                  onChange={(event) =>
                    setScopeKind(event.target.value as AssistantActionScopeKind)
                  }
                >
                  <option value="typed_input">{t("command.scope.typedInput")}</option>
                  <option value="selected_items">{t("command.scope.selectedItems")}</option>
                  <option value="today">{t("command.scope.today")}</option>
                  <option value="all_active">{t("command.scope.allActive")}</option>
                </Select>
              </label>
              <label className="settings-field">
                {t("command.action")}
                <Select
                  value={actionKind}
                  onChange={(event) =>
                    setActionKind(event.target.value as AssistantActionKind)
                  }
                >
                  {availableActions.map((action) => (
                    <option value={action} key={action}>
                      {t(`command.action.${action}` as MessageKey)}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <label className="settings-field">
              {t("command.label")}
              <Textarea
                rows={3}
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                placeholder={t("command.placeholder")}
              />
            </label>
            <div className="command-grid">
              <label className="settings-field">
                {t("command.savedAction")}
                <Select defaultValue="" onChange={(event) => handleSavedAction(event.target.value)}>
                  <option value="">{t("command.savedAction.none")}</option>
                  {savedActions.map((action) => (
                    <option value={action.id} key={action.id}>
                      {action.title}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="settings-field">
                {t("command.query")}
                <Input
                  value={command}
                  onChange={(event) => setCommand(event.target.value)}
                  placeholder={t("command.queryPlaceholder")}
                />
              </label>
            </div>
            {selectedItems.length > 0 ? (
              <div className="command-chip-row" aria-label={t("command.selectedSources")}>
                {selectedItems.map((item) => (
                  <Badge variant="muted" key={item.id}>
                    {item.title || t("item.untitled")}
                  </Badge>
                ))}
              </div>
            ) : null}
            <div className="command-actions">
              <Button type="button" disabled={busy || command.trim().length === 0} onClick={() => void run("clean_text")}>
                {t("command.action.clean")}
              </Button>
              <Button type="button" variant="outline" disabled={busy || command.trim().length === 0} onClick={() => void run("summarize_text")}>
                {t("command.action.summarize")}
              </Button>
              <Button type="button" variant="outline" disabled={busy || command.trim().length === 0} onClick={() => void run("search")}>
                {t("command.action.search")}
              </Button>
              <Button type="submit" variant="primary" disabled={!canRun}>
                {busy ? t("command.running") : t("command.run")}
              </Button>
            </div>
          </form>
          {error ? <Alert variant="error">{error}</Alert> : null}
          {result ? (
            <CommandResultCard
              result={result}
              items={items}
              onApplyProposal={handleApplyProposal}
            />
          ) : null}
          {history.length > 0 ? (
            <section className="command-history" aria-label={t("command.history")}>
              <h3>{t("command.history")}</h3>
              {history.map((entry) => (
                <button
                  type="button"
                  className="command-history-row"
                  key={entry.id}
                  onClick={() => {
                    setActionKind(entry.actionKind as AssistantActionKind);
                    setScopeKind(entry.scope as AssistantActionScopeKind);
                    setCommand(entry.inputPreview);
                  }}
                >
                  <strong>{entry.actionKind}</strong>
                  <span>{entry.resultPreview || entry.inputPreview}</span>
                </button>
              ))}
            </section>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
