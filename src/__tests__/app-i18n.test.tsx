import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { listHydratedItems } from "../lib/api";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  archiveItem: vi.fn(),
  deleteItem: vi.fn(),
  getSettings: vi.fn(),
  ingestFolderOnce: vi.fn(),
  listHydratedItems: vi.fn(),
  listDueReminders: vi.fn(),
  markReminderSent: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
  retryFailedItems: vi.fn(),
  runAssistantAction: vi.fn(),
  saveSettings: vi.fn(),
  updateItem: vi.fn(),
  updateTodo: vi.fn(),
  validateWatchFolder: vi.fn(),
}));

describe("App localization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listHydratedItems).mockResolvedValue([]);
  });

  it("uses Chinese shell labels when following a Chinese system language", async () => {
    renderWithI18n(<App />, {
      languagePreference: "system",
      systemLanguage: "zh-CN",
    });

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());

    expect(screen.getByRole("button", { name: "收集箱" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "今日" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "待处理" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "搜索" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "设置" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "收集箱" })).toBeInTheDocument();
  });

  it("uses English shell labels when English is selected over a Chinese system language", async () => {
    renderWithI18n(<App />, {
      languagePreference: "en-US",
      systemLanguage: "zh-CN",
    });

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());

    expect(screen.getByRole("button", { name: "Inbox" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pending" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });

  it("switches localized views by stable id", async () => {
    renderWithI18n(<App />, {
      languagePreference: "system",
      systemLanguage: "zh-CN",
    });

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "搜索" }));

    expect(screen.getByRole("heading", { name: "搜索" })).toBeInTheDocument();
  });
});
