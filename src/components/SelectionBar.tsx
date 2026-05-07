import { Archive, RotateCcw, Sparkles, X } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import { Button } from "./ui";

interface SelectionBarProps {
  selectedCount: number;
  failedSelectedCount: number;
  onClear: () => void;
  onRunCommand: () => void;
  onArchiveSelected?: () => Promise<void> | void;
  onRetrySelectedFailed?: () => Promise<void> | void;
}

export default function SelectionBar({
  selectedCount,
  failedSelectedCount,
  onClear,
  onRunCommand,
  onArchiveSelected,
  onRetrySelectedFailed,
}: SelectionBarProps) {
  const { t } = useI18n();

  if (selectedCount === 0) {
    return null;
  }

  return (
    <section className="selection-bar" aria-label={t("selection.barLabel")}>
      <strong>{t("selection.selectedCount", { count: selectedCount })}</strong>
      <div className="selection-actions">
        <Button type="button" variant="ghost" size="sm" icon={<X size={15} />} onClick={onClear}>
          {t("selection.clear")}
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={<Sparkles size={15} />}
          onClick={onRunCommand}
        >
          {t("selection.runCommand")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<Archive size={15} />}
          disabled={!onArchiveSelected}
          onClick={() => void onArchiveSelected?.()}
        >
          {t("selection.archiveSelected")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon={<RotateCcw size={15} />}
          disabled={!onRetrySelectedFailed || failedSelectedCount === 0}
          onClick={() => void onRetrySelectedFailed?.()}
        >
          {t("selection.retrySelectedFailed", { count: failedSelectedCount })}
        </Button>
      </div>
    </section>
  );
}
