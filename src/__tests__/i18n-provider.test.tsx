import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/I18nProvider";
import { LANGUAGE_STORAGE_KEY, type LanguagePreference } from "../i18n/language";
import { useI18n } from "../i18n/useI18n";

function TranslationProbe() {
  const { language, preference, setPreference, t } = useI18n();

  return (
    <div>
      <p data-testid="language">{language}</p>
      <p data-testid="preference">{preference}</p>
      <p data-testid="translation">{t("search.matches", { count: 3 })}</p>
      <button type="button" onClick={() => setPreference("zh-CN")}>
        set Chinese
      </button>
    </div>
  );
}

function renderProbe(options: {
  initialPreference?: LanguagePreference;
  initialSystemLanguage?: string;
} = {}) {
  return render(
    <I18nProvider
      initialPreference={options.initialPreference}
      initialSystemLanguage={options.initialSystemLanguage}
    >
      <TranslationProbe />
    </I18nProvider>,
  );
}

describe("I18nProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("translates and interpolates through t", () => {
    renderProbe({ initialPreference: "zh-CN" });

    expect(screen.getByTestId("translation")).toHaveTextContent("3 条结果");
  });

  it("reads a valid saved preference", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "zh-CN");

    renderProbe({ initialSystemLanguage: "en-US" });

    expect(screen.getByTestId("preference")).toHaveTextContent("zh-CN");
    expect(screen.getByTestId("language")).toHaveTextContent("zh-CN");
  });

  it("ignores an invalid saved preference", () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "ja-JP");

    renderProbe({ initialSystemLanguage: "en-US" });

    expect(screen.getByTestId("preference")).toHaveTextContent("system");
    expect(screen.getByTestId("language")).toHaveTextContent("en-US");
  });

  it("persists setPreference updates", async () => {
    renderProbe({ initialPreference: "en-US" });

    await userEvent.click(screen.getByRole("button", { name: "set Chinese" }));

    expect(screen.getByTestId("preference")).toHaveTextContent("zh-CN");
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("zh-CN");
  });

  it("falls back to system when localStorage get throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    renderProbe({ initialSystemLanguage: "zh-TW" });

    expect(screen.getByTestId("preference")).toHaveTextContent("system");
    expect(screen.getByTestId("language")).toHaveTextContent("zh-CN");
  });

  it("keeps in-memory preference when localStorage set throws", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "QuotaExceededError");
    });

    renderProbe({ initialPreference: "en-US" });

    await userEvent.click(screen.getByRole("button", { name: "set Chinese" }));

    expect(screen.getByTestId("preference")).toHaveTextContent("zh-CN");
    expect(screen.getByTestId("language")).toHaveTextContent("zh-CN");
  });

  it("reacts to languagechange when following system language", () => {
    const languageSpy = vi
      .spyOn(window.navigator, "language", "get")
      .mockReturnValueOnce("en-US")
      .mockReturnValue("zh-Hans-CN");

    renderProbe();

    expect(screen.getByTestId("language")).toHaveTextContent("en-US");

    act(() => {
      window.dispatchEvent(new Event("languagechange"));
    });

    expect(screen.getByTestId("language")).toHaveTextContent("zh-CN");
    expect(languageSpy).toHaveBeenCalled();
  });
});
