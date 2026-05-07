import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsView from "../components/SettingsView";
import {
  getSettings,
  listWatchedFolders,
  saveSettings,
  testProvider,
} from "../lib/api";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  addWatchedFolder: vi.fn(),
  getSettings: vi.fn(),
  listWatchedFolders: vi.fn(),
  removeWatchedFolder: vi.fn(),
  saveSettings: vi.fn(),
  scanAllWatchedFolders: vi.fn(),
  scanWatchedFolder: vi.fn(),
  testProvider: vi.fn(),
  updateWatchedFolder: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getSettings).mockResolvedValue({
    providerMode: "basic",
    baseUrl: null,
    model: null,
    localOnly: true,
    sendForEnrichment: false,
  });
  vi.mocked(saveSettings).mockImplementation(async (settings) => settings);
  vi.mocked(testProvider).mockResolvedValue({
    status: "ok",
    mode: "open_ai_compatible",
    model: "qwen-plus",
    message: "Provider reached",
  });
  vi.mocked(listWatchedFolders).mockResolvedValue([]);
});

describe("SettingsView", () => {
  it("loads provider settings and persists provider changes without saving the session API key", async () => {
    vi.mocked(getSettings).mockResolvedValue({
      providerMode: "open_ai_compatible",
      baseUrl: "https://api.example.com/v1",
      model: "gpt-4o-mini",
      localOnly: false,
      sendForEnrichment: true,
    });
    renderWithI18n(<SettingsView />);

    expect(await screen.findByDisplayValue("https://api.example.com/v1")).toBeInTheDocument();
    expect(screen.getByDisplayValue("gpt-4o-mini")).toBeInTheDocument();
    expect(screen.getByLabelText("Send captured text to provider")).toBeChecked();

    await userEvent.clear(screen.getByLabelText("Model"));
    await userEvent.type(screen.getByLabelText("Model"), "qwen-plus");
    await userEvent.type(screen.getByLabelText("Session API key"), "session-secret");
    await userEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(saveSettings).toHaveBeenCalledWith({
      providerMode: "open_ai_compatible",
      baseUrl: "https://api.example.com/v1",
      model: "qwen-plus",
      localOnly: false,
      sendForEnrichment: true,
    });
    expect(saveSettings).not.toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: "session-secret" }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Settings saved");
  });

  it("uses mode tabs and tests the provider with the session-only key", async () => {
    vi.mocked(getSettings).mockResolvedValue({
      providerMode: "open_ai_compatible",
      baseUrl: "https://api.example.com/v1",
      model: "qwen-plus",
      localOnly: false,
      sendForEnrichment: true,
    });
    renderWithI18n(<SettingsView />);

    expect(await screen.findByRole("radio", { name: "OpenAI-compatible API" })).toHaveAttribute(
      "type",
      "radio",
    );
    expect(screen.getByRole("radio", { name: "Ollama local endpoint" })).toHaveAttribute(
      "type",
      "radio",
    );

    await userEvent.type(screen.getByLabelText("Session API key"), "session-secret");
    await userEvent.click(screen.getByRole("button", { name: "Test provider" }));

    expect(testProvider).toHaveBeenCalledWith({ apiKey: "session-secret" });
    expect(await screen.findByRole("status")).toHaveTextContent("Provider reached");
  });

  it("clears provider sending when local-only mode is turned back on", async () => {
    renderWithI18n(<SettingsView />);

    const localOnly = await screen.findByLabelText("Local-only mode");
    const sendToProvider = screen.getByLabelText("Send captured text to provider");

    expect(sendToProvider).toBeDisabled();

    await userEvent.click(localOnly);
    await userEvent.click(sendToProvider);

    expect(sendToProvider).toBeChecked();

    await userEvent.click(localOnly);

    expect(sendToProvider).toBeDisabled();
    expect(sendToProvider).not.toBeChecked();
  });

  it("shows provider privacy guidance", async () => {
    renderWithI18n(<SettingsView />);

    expect(
      await screen.findByText("API keys stay in memory for this session only."),
    ).toBeInTheDocument();
  });

  it("switches language preference from Settings", async () => {
    renderWithI18n(<SettingsView />, {
      languagePreference: "en-US",
      systemLanguage: "en-US",
    });

    await userEvent.selectOptions(screen.getByLabelText("Current language"), "zh-CN");

    expect(screen.getByRole("heading", { name: "语言" })).toBeInTheDocument();
    expect(window.localStorage.getItem("ai-inbox.language-preference")).toBe("zh-CN");
  });

  it("shows Chinese watched-folder labels", async () => {
    renderWithI18n(<SettingsView />, { languagePreference: "zh-CN" });

    expect(await screen.findByLabelText("文件夹路径")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "添加文件夹" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "扫描全部" })).toBeInTheDocument();
  });
});
