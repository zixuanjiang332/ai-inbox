import { useState } from "react";
import type { AssistantActionProposal, AssistantActionResult, InboxItem } from "../lib/types";
import { useI18n } from "../i18n/useI18n";
import { Badge, Button, Card } from "./ui";

interface CommandResultCardProps {
  result: AssistantActionResult;
  items: InboxItem[];
  onApplyProposal?: (
    proposal: AssistantActionProposal,
    confirmed: boolean,
  ) => Promise<unknown> | unknown;
}

function isDestructiveProposal(proposal: AssistantActionProposal): boolean {
  return /archive|delete|remove|destructive/i.test(proposal.kind);
}

export default function CommandResultCard({
  result,
  items,
  onApplyProposal,
}: CommandResultCardProps) {
  const { t } = useI18n();
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const sourceItems = result.itemIds
    .map((itemId) => items.find((item) => item.id === itemId))
    .filter((item): item is InboxItem => Boolean(item));

  function handleProposal(proposal: AssistantActionProposal) {
    const destructive = isDestructiveProposal(proposal);
    if (destructive && confirmingId !== proposal.id) {
      setConfirmingId(proposal.id);
      return;
    }
    setConfirmingId(null);
    void onApplyProposal?.(proposal, destructive);
  }

  return (
    <Card className="command-result-card" role="status">
      <div className="command-result-header">
        <div>
          <h3>{result.title}</h3>
          <p>{result.body}</p>
        </div>
        <Badge variant={result.providerUsed ? "success" : "muted"}>
          {result.providerUsed ? t("command.provider") : t("command.local")}
        </Badge>
      </div>
      {sourceItems.length > 0 ? (
        <div className="command-chip-row" aria-label={t("command.sources")}>
          {sourceItems.map((item) => (
            <Badge key={item.id} variant="muted">
              {item.title || t("item.untitled")}
            </Badge>
          ))}
        </div>
      ) : null}
      {result.proposals.length > 0 ? (
        <div className="command-proposals" aria-label={t("command.proposals")}>
          {result.proposals.map((proposal) => (
            <Button
              type="button"
              variant={isDestructiveProposal(proposal) ? "destructive" : "outline"}
              size="sm"
              key={proposal.id}
              disabled={!onApplyProposal}
              onClick={() => handleProposal(proposal)}
            >
              {confirmingId === proposal.id ? t("command.confirmProposal") : proposal.label}
            </Button>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
