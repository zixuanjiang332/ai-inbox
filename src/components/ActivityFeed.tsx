import type { ActivityEntry } from "../app/useActivityFeed";
import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "./ui";

interface ActivityFeedProps {
  entries: ActivityEntry[];
  onOpenPending: () => void;
}

const statusVariant: Record<
  ActivityEntry["status"],
  "default" | "success" | "warning" | "destructive" | "muted"
> = {
  queued: "warning",
  running: "default",
  success: "success",
  failed: "destructive",
  skipped: "muted",
};

const statusLabelKey: Record<ActivityEntry["status"], MessageKey> = {
  queued: "activity.status.queued",
  running: "activity.status.running",
  success: "activity.status.success",
  failed: "activity.status.failed",
  skipped: "activity.status.skipped",
};

export default function ActivityFeed({ entries, onOpenPending }: ActivityFeedProps) {
  const { t } = useI18n();

  return (
    <Card className="activity-feed" aria-label={t("activity.title")}>
      <CardHeader className="activity-feed-header">
        <CardTitle>{t("activity.title")}</CardTitle>
        <span>{entries.length > 0 ? t("activity.recent") : t("activity.empty")}</span>
      </CardHeader>
      <CardContent>
        {entries.length > 0 ? (
          <ol className="activity-feed-list">
            {entries.map((entry) => (
              <li className={`activity-row activity-${entry.kind}`} key={entry.id}>
                <div className="activity-main">
                  <div className="activity-title-row">
                    <strong>{entry.title}</strong>
                    <Badge variant={statusVariant[entry.status]}>
                      {t(statusLabelKey[entry.status])}
                    </Badge>
                  </div>
                  {entry.detail ? <p>{entry.detail}</p> : null}
                </div>
                {entry.status === "failed" ? (
                  <Button type="button" size="sm" variant="outline" onClick={onOpenPending}>
                    {t("activity.openPending")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="activity-empty">{t("activity.emptyBody")}</p>
        )}
      </CardContent>
    </Card>
  );
}
