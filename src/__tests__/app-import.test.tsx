import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { open } from "@tauri-apps/plugin-dialog";
import App from "../App";
import type { InboxItem } from "../lib/types";
import { createFileItem, createTextItem, ingestFolderOnce, listHydratedItems } from "../lib/api";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  archiveItem: vi.fn(),
  deleteItem: vi.fn(),
  getSettings: vi.fn(),
  ingestFolderOnce: vi.fn(),
  listHydratedItems: vi.fn(),
  listDueReminders: vi.fn(),
  listImportMetadata: vi.fn(),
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

const importedItem: InboxItem = {
  id: "imported-1",
  sourceType: "file",
  sourceLabel: "ok.txt",
  title: "Imported ok.txt",
  summary: "Imported file",
  extractedText: "ok",
  originalText: "",
  filePath: "C:/tmp/ok.txt",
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
};

describe("App file import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps successful imports when another selected file fails", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);
    vi.mocked(open).mockResolvedValue(["C:/tmp/ok.txt", "C:/tmp/fail.txt"]);
    vi.mocked(createFileItem)
      .mockResolvedValueOnce(importedItem)
      .mockRejectedValueOnce(new Error("disk read failed"));

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Import files" }));

    expect(await screen.findByText("Imported ok.txt")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("1 file failed to import.");
  });

  it("shows folder scan imports in app state without reloading", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);
    vi.mocked(ingestFolderOnce).mockResolvedValue({
      items: [importedItem],
      failedCount: 1,
    });

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    await userEvent.type(screen.getByLabelText("Folder path"), "C:/tmp");
    await userEvent.click(screen.getByRole("button", { name: "Scan folder now" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Imported 1 item, 1 failed",
    );
    await userEvent.click(screen.getByRole("button", { name: "Inbox" }));

    expect(await screen.findByText("Imported ok.txt")).toBeInTheDocument();
  });

  it("persists clipboard captures with clipboard source metadata", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockResolvedValue(" clipboard note "),
      },
    });
    vi.mocked(listHydratedItems).mockResolvedValue([]);
    vi.mocked(createTextItem).mockResolvedValue({
      ...importedItem,
      id: "clipboard-1",
      sourceType: "clipboard",
      sourceLabel: "Clipboard",
      title: "clipboard note",
      filePath: null,
    });

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(createTextItem).toHaveBeenCalledWith({
      text: "clipboard note",
      sourceType: "clipboard",
      sourceLabel: "Clipboard",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Saved to inbox and queued for processing.",
    );
  });
});
