import { Save, TestTube2 } from "lucide-react";
import { useProviderSettings } from "../app/useProviderSettings";
import { useI18n } from "../i18n/useI18n";
import type { ProviderMode } from "../lib/types";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Tabs,
} from "./ui";

const providerModeOptions = ["basic", "open_ai_compatible", "ollama"] as const;

export default function ProviderSetupPanel() {
  const { t } = useI18n();
  const provider = useProviderSettings({
    saving: t("settings.saving"),
    saved: t("settings.saved"),
    testing: t("settings.provider.testing"),
  });
  const modeOptions = providerModeOptions.map((mode) => ({
    value: mode,
    label:
      mode === "basic"
        ? t("settings.aiMode.basic")
        : mode === "open_ai_compatible"
          ? t("settings.aiMode.openai")
          : t("settings.aiMode.ollama"),
  }));
  const activeModeLabel =
    modeOptions.find((mode) => mode.value === provider.providerMode)?.label ??
    t("settings.aiMode.basic");

  return (
    <Card>
      <CardHeader className="settings-section-header">
        <CardTitle>{t("settings.providerSetup.title")}</CardTitle>
        <span>{activeModeLabel}</span>
      </CardHeader>
      <CardContent>
        <Tabs
          label={t("settings.aiMode.title")}
          name="ai-mode"
          options={modeOptions}
          value={provider.providerMode}
          onChange={(value) => provider.setProviderMode(value as ProviderMode)}
        />
        <label className="settings-field">
          {t("settings.provider.baseUrl")}
          <Input
            type="url"
            placeholder={t("settings.provider.baseUrlPlaceholder")}
            value={provider.baseUrl}
            disabled={provider.localOnly}
            onChange={(event) => provider.setBaseUrl(event.target.value)}
          />
        </label>
        <label className="settings-field">
          {t("settings.provider.model")}
          <Input
            type="text"
            placeholder={t("settings.provider.modelPlaceholder")}
            value={provider.model}
            disabled={provider.localOnly}
            onChange={(event) => provider.setModel(event.target.value)}
          />
        </label>
        <label className="settings-field">
          {t("settings.provider.sessionApiKey")}
          <Input
            type="password"
            placeholder={t("settings.provider.sessionApiKeyPlaceholder")}
            value={provider.apiKey}
            disabled={provider.localOnly}
            onChange={(event) => provider.setApiKey(event.target.value)}
          />
        </label>
        <label className="toggle-row">
          <Input
            type="checkbox"
            checked={provider.localOnly}
            onChange={(event) => provider.setLocalOnly(event.target.checked)}
          />
          <span>{t("settings.privacy.localOnly")}</span>
        </label>
        <label className="toggle-row">
          <Input
            type="checkbox"
            checked={!provider.localOnly && provider.sendForEnrichment}
            disabled={provider.localOnly}
            onChange={(event) => provider.setSendForEnrichment(event.target.checked)}
          />
          <span>{t("settings.privacy.sendToProvider")}</span>
        </label>
        <p className="settings-privacy-note">{t("settings.provider.privacyNote")}</p>
        <div className="settings-save-row">
          <Button
            type="button"
            variant="outline"
            disabled={provider.localOnly || provider.isTesting}
            icon={<TestTube2 aria-hidden="true" focusable="false" size={16} />}
            onClick={() => void provider.test()}
          >
            {provider.isTesting ? t("settings.provider.testing") : t("settings.provider.test")}
          </Button>
          <Button
            type="button"
            disabled={provider.isSaving}
            icon={<Save aria-hidden="true" focusable="false" size={16} />}
            onClick={() => void provider.save()}
          >
            {provider.isSaving ? t("settings.saving") : t("settings.save")}
          </Button>
        </div>
        {provider.status ? (
          <Alert
            className={`settings-status settings-status-${provider.status.kind}`}
            variant={provider.status.kind === "error" ? "error" : provider.status.kind}
          >
            {provider.status.message}
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
