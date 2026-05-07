import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsView from "../components/SettingsView";
import { getSettings, ingestFolderOnce, saveSettings, validateWatchFolder } from "../lib/api";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  getSettings: vi.fn(),
  ingestFolderOnce: vi.fn(),
  saveSettings: vi.fn(),
  validateWatchFolder: vi.fn(),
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
});

describe("SettingsView", () => {
  it("loads provider settings and persists provider changes", async () => {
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
    await userEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(saveSettings).toHaveBeenCalledWith({
      providerMode: "open_ai_compatible",
      baseUrl: "https://api.example.com/v1",
      model: "qwen-plus",
      localOnly: false,
      sendForEnrichment: true,
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Settings saved");
  });

  it("uses native radio inputs for AI mode choices", () => {
    renderWithI18n(<SettingsView />);

    expect(screen.getByRole("radio", { name: "OpenAI-compatible API" })).toHaveAttribute(
      "type",
      "radio",
    );
    expect(screen.getByRole("radio", { name: "Ollama local endpoint" })).toHaveAttribute(
      "type",
      "radio",
    );
  });

  it("clears provider sending when local-only mode is turned back on", async () => {
    renderWithI18n(<SettingsView />);

    const localOnly = screen.getByLabelText("Local-only mode");
    const sendToProvider = screen.getByLabelText("Send captured text to provider");

    expect(sendToProvider).toBeDisabled();

    await userEvent.click(localOnly);
    await userEvent.click(sendToProvider);

    expect(sendToProvider).toBeChecked();

    await userEvent.click(localOnly);

    expect(sendToProvider).toBeDisabled();
    expect(sendToProvider).not.toBeChecked();
  });

  it("validates and adds a watched folder", async () => {
    vi.mocked(validateWatchFolder).mockResolvedValue("C:/Users/PC/Inbox");
    renderWithI18n(<SettingsView />);

    await userEvent.type(screen.getByLabelText("Folder path"), " C:/Users/PC/Inbox ");
    await userEvent.click(screen.getByRole("button", { name: "Add folder" }));

    expect(await screen.findByText("C:/Users/PC/Inbox")).toBeInTheDocument();
    expect(validateWatchFolder).toHaveBeenCalledWith(" C:/Users/PC/Inbox ");
    expect(screen.getByLabelText("Folder path")).toHaveValue("");
  });

  it("shows watched folder validation errors", async () => {
    vi.mocked(validateWatchFolder).mockRejectedValue("Watch folder path cannot be empty");
    renderWithI18n(<SettingsView />);

    await userEvent.click(screen.getByRole("button", { name: "Add folder" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Watch folder path cannot be empty",
    );
  });

  it("scans the typed watched folder and reports imported items", async () => {
    vi.mocked(ingestFolderOnce).mockResolvedValue({
      items: [
        {
          id: "file-1",
          sourceType: "file",
          sourceLabel: "message.txt",
          title: "message.txt",
          summary: "Imported file",
          extractedText: "hello",
          originalText: "",
          filePath: "C:/Users/PC/Inbox/message.txt",
          createdAt: "2026-05-06T12:00:00Z",
          updatedAt: "2026-05-06T12:00:00Z",
          status: "pending",
          importance: "normal",
          errorMessage: null,
          archivedAt: null,
          deletedAt: null,
          processedAt: null,
          processingAttempts: 0,
          lastProcessedAt: null,
          tags: [],
          todos: [],
          reminders: [],
        },
      ],
      failedCount: 0,
    });
    renderWithI18n(<SettingsView />);

    await userEvent.type(screen.getByLabelText("Folder path"), "C:/Users/PC/Inbox");
    await userEvent.click(screen.getByRole("button", { name: "Scan folder now" }));

    expect(ingestFolderOnce).toHaveBeenCalledWith("C:/Users/PC/Inbox");
    expect(await screen.findByRole("status")).toHaveTextContent("Imported 1 item");
  });

  it("reports partial folder scan failures", async () => {
    vi.mocked(ingestFolderOnce).mockResolvedValue({
      items: [
        {
          id: "file-1",
          sourceType: "file",
          sourceLabel: "message.txt",
          title: "message.txt",
          summary: "Imported file",
          extractedText: "hello",
          originalText: "",
          filePath: "C:/Users/PC/Inbox/message.txt",
          createdAt: "2026-05-06T12:00:00Z",
          updatedAt: "2026-05-06T12:00:00Z",
          status: "pending",
          importance: "normal",
          errorMessage: null,
          archivedAt: null,
          deletedAt: null,
          processedAt: null,
          processingAttempts: 0,
          lastProcessedAt: null,
          tags: [],
          todos: [],
          reminders: [],
        },
        {
          id: "file-2",
          sourceType: "file",
          sourceLabel: "notes.txt",
          title: "notes.txt",
          summary: "Imported file",
          extractedText: "notes",
          originalText: "",
          filePath: "C:/Users/PC/Inbox/notes.txt",
          createdAt: "2026-05-06T12:00:00Z",
          updatedAt: "2026-05-06T12:00:00Z",
          status: "pending",
          importance: "normal",
          errorMessage: null,
          archivedAt: null,
          deletedAt: null,
          processedAt: null,
          processingAttempts: 0,
          lastProcessedAt: null,
          tags: [],
          todos: [],
          reminders: [],
        },
      ],
      failedCount: 1,
    });
    renderWithI18n(<SettingsView />);

    await userEvent.type(screen.getByLabelText("Folder path"), "C:/Users/PC/Inbox");
    await userEvent.click(screen.getByRole("button", { name: "Scan folder now" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Imported 2 items, 1 failed",
    );
  });

  it("disables folder scanning when the path is empty", () => {
    renderWithI18n(<SettingsView />);

    expect(screen.getByRole("button", { name: "Scan folder now" })).toBeDisabled();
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

  it("shows Chinese watched-folder labels", () => {
    renderWithI18n(<SettingsView />, { languagePreference: "zh-CN" });

    expect(screen.getByLabelText("文件夹路径")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "添加文件夹" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "立即扫描" })).toBeDisabled();
  });
});
