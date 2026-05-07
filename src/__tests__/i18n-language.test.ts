import { describe, expect, it } from "vitest";
import {
  LANGUAGE_STORAGE_KEY,
  getValidLanguagePreference,
  resolveLanguage,
} from "../i18n/language";

describe("language resolution", () => {
  it("exports the stable localStorage key", () => {
    expect(LANGUAGE_STORAGE_KEY).toBe("ai-inbox.language-preference");
  });

  it("uses explicit Chinese preference", () => {
    expect(resolveLanguage("zh-CN", "en-US")).toBe("zh-CN");
  });

  it("uses explicit English preference", () => {
    expect(resolveLanguage("en-US", "zh-CN")).toBe("en-US");
  });

  it("resolves system Chinese languages to zh-CN", () => {
    expect(resolveLanguage("system", "zh-Hans-CN")).toBe("zh-CN");
    expect(resolveLanguage("system", "zh-TW")).toBe("zh-CN");
  });

  it("resolves non-Chinese system languages to en-US", () => {
    expect(resolveLanguage("system", "fr-FR")).toBe("en-US");
    expect(resolveLanguage("system", "")).toBe("en-US");
  });

  it("ignores invalid saved preferences", () => {
    expect(getValidLanguagePreference("zh-CN")).toBe("zh-CN");
    expect(getValidLanguagePreference("en-US")).toBe("en-US");
    expect(getValidLanguagePreference("system")).toBe("system");
    expect(getValidLanguagePreference("ja-JP")).toBeNull();
    expect(getValidLanguagePreference(null)).toBeNull();
  });
});
