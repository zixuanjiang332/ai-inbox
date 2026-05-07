import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";
import { I18nProvider } from "../i18n/I18nProvider";
import type { LanguagePreference } from "../i18n/language";

interface RenderWithI18nOptions extends Omit<RenderOptions, "wrapper"> {
  languagePreference?: LanguagePreference;
  systemLanguage?: string;
}

export function renderWithI18n(
  ui: ReactElement,
  {
    languagePreference = "en-US",
    systemLanguage = "en-US",
    ...renderOptions
  }: RenderWithI18nOptions = {},
) {
  return render(ui, {
    wrapper({ children }) {
      return (
        <I18nProvider
          initialPreference={languagePreference}
          initialSystemLanguage={systemLanguage}
        >
          {children}
        </I18nProvider>
      );
    },
    ...renderOptions,
  });
}
