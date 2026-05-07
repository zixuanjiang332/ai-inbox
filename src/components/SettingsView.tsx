import { FolderPlus, FolderSearch, Save } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import type { LanguagePreference } from "../i18n/language";
import { useI18n } from "../i18n/useI18n";
import { getSettings, ingestFolderOnce, saveSettings, validateWatchFolder } from "../lib/api";
import type { AppSettings, FolderIngestResult, ProviderMode } from "../lib/types";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  HelpCard,
  Input,
  Select,
  Tabs,
  Alert,
} from "./ui";

const aiModeValues = ["basic", "open_ai_compatible", "ollama"] as const;

type AiMode = ProviderMode;
type WatchFolderStatus = {
  kind: "error" | "info" | "success";
  message: string;
};

const defaultSettings: AppSettings = {
  providerMode: "basic",
  baseUrl: null,
  model: null,
  localOnly: true,
  sendForEnrichment: false,
};

interface SettingsViewProps {
  onScanWatchFolder?: (path: string) => Promise<FolderIngestResult>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function SettingsView({ onScanWatchFolder = ingestFolderOnce }: SettingsViewProps) {
  const { preference, setPreference, t } = useI18n();
  const [aiMode, setAiMode] = useState<AiMode>("basic");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [localOnly, setLocalOnly] = useState(true);
  const [sendForEnrichment, setSendForEnrichment] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState<WatchFolderStatus | null>(null);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [watchFolderPath, setWatchFolderPath] = useState("");
  const [watchedFolders, setWatchedFolders] = useState<string[]>([]);
  const [watchFolderStatus, setWatchFolderStatus] = useState<WatchFolderStatus | null>(null);
  const [isValidatingWatchFolder, setIsValidatingWatchFolder] = useState(false);
  const [isScanningWatchFolder, setIsScanningWatchFolder] = useState(false);
  const aiModeOptions = [
    { label: t("settings.aiMode.basic"), value: "basic" },
    { label: t("settings.aiMode.openai"), value: "open_ai_compatible" },
    { label: t("settings.aiMode.ollama"), value: "ollama" },
  ] as const;
  const activeModeLabel =
    aiModeOptions.find((mode) => mode.value === aiMode)?.label ?? t("settings.aiMode.basic");
  const watchFolderCountLabel =
    watchedFolders.length === 0
      ? t("settings.watch.none")
      : t("settings.watch.count", { count: watchedFolders.length });
  const canScanWatchFolder = watchFolderPath.trim().length > 0 && !isScanningWatchFolder;

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        const settings = await getSettings();
        if (cancelled) {
          return;
        }
        setAiMode(settings.providerMode);
        setBaseUrl(settings.baseUrl ?? "");
        setModel(settings.model ?? "");
        setLocalOnly(settings.localOnly);
        setSendForEnrichment(settings.localOnly ? false : settings.sendForEnrichment);
      } catch (error) {
        if (!cancelled) {
          setSettingsStatus({ kind: "error", message: errorMessage(error) });
        }
      }
    }

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  function handleLocalOnlyChange(enabled: boolean) {
    setLocalOnly(enabled);
    if (enabled) {
      setSendForEnrichment(false);
    }
  }

  async function handleSaveSettings() {
    setIsSavingSettings(true);
    setSettingsStatus({ kind: "info", message: t("settings.saving") });

    try {
      const saved = await saveSettings({
        ...defaultSettings,
        providerMode: aiMode,
        baseUrl: baseUrl.trim() || null,
        model: model.trim() || null,
        localOnly,
        sendForEnrichment: localOnly ? false : sendForEnrichment,
      });
      setAiMode(saved.providerMode);
      setBaseUrl(saved.baseUrl ?? "");
      setModel(saved.model ?? "");
      setLocalOnly(saved.localOnly);
      setSendForEnrichment(saved.localOnly ? false : saved.sendForEnrichment);
      setSettingsStatus({ kind: "success", message: t("settings.saved") });
    } catch (error) {
      setSettingsStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleAddWatchFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsValidatingWatchFolder(true);
    setWatchFolderStatus({ kind: "info", message: t("settings.watch.checkingFolder") });

    try {
      const normalizedPath = await validateWatchFolder(watchFolderPath);
      setWatchedFolders((current) =>
        current.includes(normalizedPath) ? current : [...current, normalizedPath],
      );
      setWatchFolderPath("");
      setWatchFolderStatus({ kind: "success", message: t("settings.watch.folderAdded") });
    } catch (error) {
      setWatchFolderStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsValidatingWatchFolder(false);
    }
  }

  async function handleScanWatchFolder() {
    setIsScanningWatchFolder(true);
    setWatchFolderStatus({ kind: "info", message: t("settings.watch.scanningFolder") });

    try {
      const result = await onScanWatchFolder(watchFolderPath);
      const message =
        result.failedCount > 0
          ? result.items.length === 1
            ? t("settings.watch.importedOneWithFailures", { failed: result.failedCount })
            : t("settings.watch.importedWithFailures", {
                count: result.items.length,
                failed: result.failedCount,
              })
          : result.items.length === 1
            ? t("settings.watch.importedOne")
            : t("settings.watch.imported", { count: result.items.length });
      setWatchFolderStatus({
        kind: "success",
        message,
      });
    } catch (error) {
      setWatchFolderStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsScanningWatchFolder(false);
    }
  }

  return (
    <div className="settings-grid">
      <Card>
        <CardHeader>
          <CardTitle>{t("settings.language.title")}</CardTitle>
          <CardDescription>{t("settings.language.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <label className="settings-field">
            {t("settings.language.current")}
            <Select
              value={preference}
              onChange={(event) => setPreference(event.target.value as LanguagePreference)}
            >
              <option value="system">{t("settings.language.system")}</option>
              <option value="zh-CN">{t("settings.language.zh")}</option>
              <option value="en-US">{t("settings.language.en")}</option>
            </Select>
          </label>
        </CardContent>
      </Card>

      <HelpCard
        id="settings-privacy"
        title={t("help.settings.title")}
        body={t("help.settings.body")}
        actions={[t("help.settings.action1"), t("help.settings.action2")]}
      />

      <Card>
        <CardHeader className="settings-section-header">
          <CardTitle>{t("settings.aiMode.title")}</CardTitle>
          <span>{activeModeLabel}</span>
        </CardHeader>
        <CardContent>
          <Tabs
            label={t("settings.aiMode.title")}
            name="ai-mode"
            options={aiModeOptions}
            value={aiMode}
            onChange={setAiMode}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="settings-section-header">
          <CardTitle>{t("settings.provider.title")}</CardTitle>
          <span>
            {localOnly ? t("settings.provider.localOnly") : t("settings.provider.configured")}
          </span>
        </CardHeader>
        <CardContent>
          <label className="settings-field">
            {t("settings.provider.baseUrl")}
            <Input
              type="url"
              placeholder={t("settings.provider.baseUrlPlaceholder")}
              value={baseUrl}
              disabled={localOnly}
              onChange={(event) => setBaseUrl(event.target.value)}
            />
          </label>
          <label className="settings-field">
            {t("settings.provider.model")}
            <Input
              type="text"
              placeholder={t("settings.provider.modelPlaceholder")}
              value={model}
              disabled={localOnly}
              onChange={(event) => setModel(event.target.value)}
            />
          </label>
          <label className="settings-field">
            {t("settings.provider.apiKey")}
            <Input
              type="password"
              placeholder={t("settings.provider.apiKeyPlaceholder")}
              disabled={localOnly}
            />
          </label>
          <div className="settings-save-row">
            <Button
              type="button"
              disabled={isSavingSettings}
              icon={<Save aria-hidden="true" focusable="false" size={16} />}
              onClick={handleSaveSettings}
            >
              {isSavingSettings ? t("settings.saving") : t("settings.save")}
            </Button>
          </div>
          {settingsStatus ? (
            <Alert
              className={`settings-status settings-status-${settingsStatus.kind}`}
              variant={settingsStatus.kind === "error" ? "error" : settingsStatus.kind}
            >
              {settingsStatus.message}
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="settings-section-header">
          <CardTitle>{t("settings.privacy.title")}</CardTitle>
          <span>{t("settings.privacy.captureHandling")}</span>
        </CardHeader>
        <CardContent>
          <label className="toggle-row">
            <Input
              type="checkbox"
              checked={localOnly}
              onChange={(event) => handleLocalOnlyChange(event.target.checked)}
            />
            <span>{t("settings.privacy.localOnly")}</span>
          </label>
          <label className="toggle-row">
            <Input
              type="checkbox"
              checked={!localOnly && sendForEnrichment}
              disabled={localOnly}
              onChange={(event) => setSendForEnrichment(event.target.checked)}
            />
            <span>{t("settings.privacy.sendToProvider")}</span>
          </label>
          <label className="toggle-row">
            <Input type="checkbox" defaultChecked />
            <span>{t("settings.privacy.keepOriginal")}</span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="settings-section-header">
          <CardTitle>{t("settings.watch.title")}</CardTitle>
          <span>{watchFolderCountLabel}</span>
        </CardHeader>
        <CardContent>
          <form className="settings-watch-form" onSubmit={handleAddWatchFolder}>
            <label className="settings-field settings-watch-path">
              {t("settings.watch.folderPath")}
              <Input
                type="text"
                placeholder={t("settings.watch.folderPathPlaceholder")}
                value={watchFolderPath}
                onChange={(event) => setWatchFolderPath(event.target.value)}
              />
            </label>
            <Button
              type="submit"
              disabled={isValidatingWatchFolder}
              icon={<FolderPlus aria-hidden="true" focusable="false" size={16} />}
            >
              {isValidatingWatchFolder
                ? t("settings.watch.checking")
                : t("settings.watch.addFolder")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canScanWatchFolder}
              onClick={handleScanWatchFolder}
              icon={<FolderSearch aria-hidden="true" focusable="false" size={16} />}
            >
              {isScanningWatchFolder ? t("settings.watch.scanning") : t("settings.watch.scanNow")}
            </Button>
          </form>
          {watchFolderStatus ? (
            <Alert
              className={`settings-status settings-status-${watchFolderStatus.kind}`}
              variant={watchFolderStatus.kind === "error" ? "error" : watchFolderStatus.kind}
            >
              {watchFolderStatus.message}
            </Alert>
          ) : null}
          {watchedFolders.length > 0 ? (
            <ul className="settings-folder-list" aria-label={t("settings.watch.title")}>
              {watchedFolders.map((folder) => (
                <li key={folder}>{folder}</li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
