import type { LanguagePreference } from "../i18n/language";
import { useI18n } from "../i18n/useI18n";
import type { FolderIngestResult } from "../lib/types";
import ProviderSetupPanel from "./ProviderSetupPanel";
import WatchedFolderManager from "./WatchedFolderManager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  HelpCard,
  Select,
} from "./ui";

interface SettingsViewProps {
  onScanWatchFolder?: (path: string) => Promise<FolderIngestResult>;
}

export default function SettingsView({ onScanWatchFolder }: SettingsViewProps) {
  const { preference, setPreference, t } = useI18n();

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

      <ProviderSetupPanel />
      <WatchedFolderManager onScanPath={onScanWatchFolder} />
    </div>
  );
}
