import { useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n/useI18n";
import {
  type HelpCardId,
  dismissHelpCard,
  isHelpCardDismissed,
} from "../../lib/helpCards";
import { Button } from "./Button";

interface HelpCardProps {
  id: HelpCardId;
  title: string;
  body: string;
  actions: string[];
}

export function HelpCard({ id, title, body, actions }: HelpCardProps) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(() => isHelpCardDismissed(id));

  if (dismissed) {
    return null;
  }

  return (
    <section className="ui-help-card" aria-label={title}>
      <div className="ui-help-card-copy">
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="ui-help-card-actions">
          {actions.map((action) => (
            <span className="ui-help-chip" key={action}>
              {action}
            </span>
          ))}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("help.dismiss")}
        icon={<X aria-hidden="true" focusable="false" size={16} />}
        onClick={() => {
          dismissHelpCard(id);
          setDismissed(true);
        }}
      />
    </section>
  );
}
