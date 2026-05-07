import { FolderPlus, FolderSearch, RefreshCcw, Trash2 } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useWatchedFolders } from "../app/useWatchedFolders";
import type { MessageKey } from "../i18n/messages";
import { useI18n } from "../i18n/useI18n";
import type { FolderIngestResult, WatchedFolder } from "../lib/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "./ui";

interface WatchedFolderManagerProps {
  onScanPath?: (path: string) => Promise<FolderIngestResult>;
}

function formatScanTime(value: string | null): string {
  if (!value) {
    return "";
  }
  return value.replace("T", " ").slice(0, 16);
}

function scanLabel(
  folder: WatchedFolder,
  t: (key: MessageKey, values?: Record<string, string | number>) => string,
) {
  if (folder.lastError) {
    return t("settings.watch.lastError", { error: folder.lastError });
  }
  if (!folder.lastScanAt) {
    return t("settings.watch.neverScanned");
  }
  return t("settings.watch.lastScan", { time: formatScanTime(folder.lastScanAt) });
}

function formatDirectScanStatus(
  result: FolderIngestResult,
  t: (key: MessageKey, values?: Record<string, string | number>) => string,
) {
  if (result.failedCount === 0) {
    return result.items.length === 1
      ? t("settings.watch.importedOne")
      : t("settings.watch.imported", { count: result.items.length });
  }
  return result.items.length === 1
    ? t("settings.watch.importedOneWithFailures", { failed: result.failedCount })
    : t("settings.watch.importedWithFailures", {
        count: result.items.length,
        failed: result.failedCount,
      });
}

export default function WatchedFolderManager({ onScanPath }: WatchedFolderManagerProps) {
  const { t } = useI18n();
  const [path, setPath] = useState("");
  const [directScanStatus, setDirectScanStatus] = useState<{
    kind: "success" | "warning" | "error";
    message: string;
  } | null>(null);
  const [isDirectScanning, setIsDirectScanning] = useState(false);
  const watchedFolders = useWatchedFolders({
    adding: t("settings.watch.addingFolder"),
    added: t("settings.watch.folderAdded"),
    scanning: t("settings.watch.scanningFolder"),
    scanned: t("settings.watch.scannedFolder"),
    removed: t("settings.watch.folderRemoved"),
    updated: t("settings.watch.folderUpdated"),
  });
  const countLabel =
    watchedFolders.folders.length === 0
      ? t("settings.watch.none")
      : t("settings.watch.count", { count: watchedFolders.folders.length });

  async function handleAddFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedPath = path.trim();
    if (!trimmedPath) {
      return;
    }

    const added = await watchedFolders.add(trimmedPath);
    if (added) {
      setPath("");
    }
  }

  async function handleDirectScan() {
    const trimmedPath = path.trim();
    if (!trimmedPath || !onScanPath) {
      return;
    }

    setIsDirectScanning(true);
    setDirectScanStatus(null);
    try {
      const result = await onScanPath(trimmedPath);
      setDirectScanStatus({
        kind: result.failedCount > 0 ? "warning" : "success",
        message: formatDirectScanStatus(result, t),
      });
    } catch (scanError) {
      setDirectScanStatus({
        kind: "error",
        message: scanError instanceof Error ? scanError.message : String(scanError),
      });
    } finally {
      setIsDirectScanning(false);
    }
  }

  return (
    <Card>
      <CardHeader className="settings-section-header">
        <CardTitle>{t("settings.watch.title")}</CardTitle>
        <span>{watchedFolders.isLoading ? t("settings.watch.loading") : countLabel}</span>
      </CardHeader>
      <CardContent>
        <form className="settings-watch-form" onSubmit={handleAddFolder}>
          <label className="settings-field settings-watch-path">
            {t("settings.watch.folderPath")}
            <Input
              type="text"
              placeholder={t("settings.watch.folderPathPlaceholder")}
              value={path}
              onChange={(event) => setPath(event.target.value)}
            />
          </label>
          <Button
            type="submit"
            disabled={watchedFolders.isAdding || path.trim().length === 0}
            icon={<FolderPlus aria-hidden="true" focusable="false" size={16} />}
          >
            {watchedFolders.isAdding ? t("settings.watch.checking") : t("settings.watch.addFolder")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={watchedFolders.isScanningAll || watchedFolders.folders.length === 0}
            onClick={() => void watchedFolders.scanAll()}
            icon={<RefreshCcw aria-hidden="true" focusable="false" size={16} />}
          >
            {watchedFolders.isScanningAll
              ? t("settings.watch.scanning")
              : t("settings.watch.scanAll")}
          </Button>
          {onScanPath ? (
            <Button
              type="button"
              variant="outline"
              disabled={isDirectScanning || path.trim().length === 0}
              onClick={() => void handleDirectScan()}
              icon={<FolderSearch aria-hidden="true" focusable="false" size={16} />}
            >
              {isDirectScanning ? t("settings.watch.scanning") : t("settings.watch.scanNow")}
            </Button>
          ) : null}
        </form>
        {directScanStatus ? (
          <Alert
            className={`settings-status settings-status-${directScanStatus.kind}`}
            variant={directScanStatus.kind}
          >
            {directScanStatus.message}
          </Alert>
        ) : null}
        {watchedFolders.status ? (
          <Alert
            className={`settings-status settings-status-${watchedFolders.status.kind}`}
            variant={watchedFolders.status.kind === "error" ? "error" : watchedFolders.status.kind}
          >
            {watchedFolders.status.message}
          </Alert>
        ) : null}
        {watchedFolders.folders.length > 0 ? (
          <ul className="settings-folder-list" aria-label={t("settings.watch.title")}>
            {watchedFolders.folders.map((folder) => {
              const busy = watchedFolders.busyFolderId === folder.id;
              return (
                <li className="settings-folder-row" key={folder.id} aria-label={folder.path}>
                  <div className="settings-folder-main">
                    <label className="toggle-row">
                      <Input
                        type="checkbox"
                        checked={folder.enabled}
                        disabled={busy}
                        aria-label={t("settings.watch.enabled")}
                        onChange={() => void watchedFolders.toggle(folder)}
                      />
                      <span className="settings-folder-path">{folder.path}</span>
                    </label>
                    <div className="settings-folder-meta">
                      <span>{scanLabel(folder, t)}</span>
                      <Badge variant={folder.enabled ? "success" : "muted"}>
                        {folder.enabled
                          ? t("settings.watch.enabledState")
                          : t("settings.watch.disabledState")}
                      </Badge>
                    </div>
                    <div className="settings-folder-counts">
                      <Badge variant="success">
                        {t("settings.watch.importedCount", { count: folder.importedCount })}
                      </Badge>
                      <Badge variant={folder.failedCount > 0 ? "warning" : "muted"}>
                        {t("settings.watch.failedCount", { count: folder.failedCount })}
                      </Badge>
                      <Badge variant="muted">
                        {t("settings.watch.duplicateCount", { count: folder.duplicateCount })}
                      </Badge>
                    </div>
                  </div>
                  <div className="settings-folder-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void watchedFolders.scan(folder.id)}
                      icon={<FolderSearch aria-hidden="true" focusable="false" size={15} />}
                    >
                      {t("settings.watch.scan")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => void watchedFolders.remove(folder.id)}
                      icon={<Trash2 aria-hidden="true" focusable="false" size={15} />}
                    >
                      {t("settings.watch.remove")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}
