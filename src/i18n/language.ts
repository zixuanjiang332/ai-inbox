export const LANGUAGE_STORAGE_KEY = "ai-inbox.language-preference";

export const supportedLanguages = ["zh-CN", "en-US"] as const;
export const languagePreferences = ["system", ...supportedLanguages] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number];
export type LanguagePreference = (typeof languagePreferences)[number];

export function getValidLanguagePreference(value: unknown): LanguagePreference | null {
  return typeof value === "string" &&
    (languagePreferences as readonly string[]).includes(value)
    ? (value as LanguagePreference)
    : null;
}

export function resolveLanguage(
  preference: LanguagePreference,
  systemLanguage: string | undefined,
): SupportedLanguage {
  if (preference === "zh-CN" || preference === "en-US") {
    return preference;
  }

  return systemLanguage?.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}
