import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";
import type { ProcessingStatus } from "../lib/types";
import { Badge } from "./ui";

interface StatusPillProps {
  status: ProcessingStatus;
}

const statusLabelKeys: Record<ProcessingStatus, MessageKey> = {
  processed: "status.processed",
  pending: "status.pending",
  processing: "status.processing",
  failed: "status.failed",
};

const statusVariants = {
  processed: "success",
  pending: "warning",
  processing: "warning",
  failed: "destructive",
} as const satisfies Record<ProcessingStatus, "success" | "warning" | "destructive">;

export default function StatusPill({ status }: StatusPillProps) {
  const { t } = useI18n();

  return (
    <Badge className={`status-pill status-${status}`} variant={statusVariants[status]}>
      {t(statusLabelKeys[status])}
    </Badge>
  );
}
