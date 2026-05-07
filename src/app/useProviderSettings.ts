import { useEffect, useState } from "react";
import { getSettings, saveSettings, testProvider } from "../lib/api";
import type { AppSettings, ProviderMode, ProviderTestResult } from "../lib/types";

export type ProviderStatusKind = "error" | "info" | "success";

export interface ProviderStatus {
  kind: ProviderStatusKind;
  message: string;
}

export const defaultProviderSettings: AppSettings = {
  providerMode: "basic",
  baseUrl: null,
  model: null,
  localOnly: true,
  sendForEnrichment: false,
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useProviderSettings(copy: {
  saving: string;
  saved: string;
  testing: string;
}) {
  const [providerMode, setProviderMode] = useState<ProviderMode>("basic");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [localOnly, setLocalOnly] = useState(true);
  const [sendForEnrichment, setSendForEnrichment] = useState(false);
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSettings() {
      try {
        const settings = await getSettings();
        if (cancelled) {
          return;
        }
        applySettings(settings);
      } catch (error) {
        if (!cancelled) {
          setStatus({ kind: "error", message: errorMessage(error) });
        }
      }
    }

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  function applySettings(settings: AppSettings) {
    setProviderMode(settings.providerMode);
    setBaseUrl(settings.baseUrl ?? "");
    setModel(settings.model ?? "");
    setLocalOnly(settings.localOnly);
    setSendForEnrichment(settings.localOnly ? false : settings.sendForEnrichment);
  }

  function handleLocalOnlyChange(enabled: boolean) {
    setLocalOnly(enabled);
    if (enabled) {
      setSendForEnrichment(false);
    }
  }

  function toSettings(): AppSettings {
    return {
      ...defaultProviderSettings,
      providerMode,
      baseUrl: baseUrl.trim() || null,
      model: model.trim() || null,
      localOnly,
      sendForEnrichment: localOnly ? false : sendForEnrichment,
    };
  }

  async function save() {
    setIsSaving(true);
    setStatus({ kind: "info", message: copy.saving });

    try {
      const saved = await saveSettings(toSettings());
      applySettings(saved);
      setStatus({ kind: "success", message: copy.saved });
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsSaving(false);
    }
  }

  async function test(): Promise<ProviderTestResult | null> {
    setIsTesting(true);
    setStatus({ kind: "info", message: copy.testing });

    try {
      const result = await testProvider({
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      });
      setStatus({ kind: result.status === "ok" ? "success" : "error", message: result.message });
      return result;
    } catch (error) {
      setStatus({ kind: "error", message: errorMessage(error) });
      return null;
    } finally {
      setIsTesting(false);
    }
  }

  return {
    apiKey,
    baseUrl,
    isSaving,
    isTesting,
    localOnly,
    model,
    providerMode,
    sendForEnrichment,
    setApiKey,
    setBaseUrl,
    setLocalOnly: handleLocalOnlyChange,
    setModel,
    setProviderMode,
    setSendForEnrichment,
    save,
    status,
    test,
  };
}
