import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  LANGUAGE_STORAGE_KEY,
  type LanguagePreference,
  type SupportedLanguage,
  getValidLanguagePreference,
  resolveLanguage,
} from "./language";
import { messages, type MessageKey } from "./messages";

export interface I18nContextValue {
  language: SupportedLanguage;
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredPreference(): LanguagePreference {
  if (typeof window === "undefined") {
    return "system";
  }
  try {
    return getValidLanguagePreference(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)) ?? "system";
  } catch {
    return "system";
  }
}

function readSystemLanguage(): string {
  return typeof navigator === "undefined" ? "en-US" : navigator.language;
}

function writeStoredPreference(preference: LanguagePreference) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, preference);
  } catch {
    // Keep the in-memory preference even when browser storage is unavailable.
  }
}

function interpolate(message: string, values: Record<string, string | number> = {}) {
  return Object.entries(values).reduce(
    (current, [key, value]) => current.split(`{{${key}}}`).join(String(value)),
    message,
  );
}

interface I18nProviderProps {
  children: ReactNode;
  initialPreference?: LanguagePreference;
  initialSystemLanguage?: string;
}

export function I18nProvider({
  children,
  initialPreference,
  initialSystemLanguage,
}: I18nProviderProps) {
  const [preference, setPreferenceState] = useState<LanguagePreference>(
    initialPreference ?? readStoredPreference,
  );
  const [systemLanguage, setSystemLanguage] = useState(initialSystemLanguage ?? readSystemLanguage);
  const language = resolveLanguage(preference, systemLanguage);

  useEffect(() => {
    if (typeof window === "undefined" || !window.addEventListener || !window.removeEventListener) {
      return;
    }

    function handleLanguageChange() {
      setSystemLanguage(readSystemLanguage());
    }

    window.addEventListener("languagechange", handleLanguageChange);
    return () => window.removeEventListener("languagechange", handleLanguageChange);
  }, []);

  const setPreference = useCallback((nextPreference: LanguagePreference) => {
    setPreferenceState(nextPreference);
    writeStoredPreference(nextPreference);
  }, []);

  const t = useCallback(
    (key: MessageKey, values?: Record<string, string | number>) => {
      const message = messages[language][key] ?? messages["en-US"][key] ?? key;
      return interpolate(message, values);
    },
    [language],
  );

  const value = useMemo(
    () => ({ language, preference, setPreference, t }),
    [language, preference, setPreference, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
