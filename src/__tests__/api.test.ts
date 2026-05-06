import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { createFileItem, previewNotification, validateWatchFolder } from "../lib/api";
import type { BackendInboxItem } from "../lib/types";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createFileItem", () => {
  it("invokes the backend file capture command and maps the item", async () => {
    const backendItem: BackendInboxItem = {
      id: "file-1",
      source_type: "file",
      source_label: "report.pdf",
      title: "report.pdf",
      summary: "Imported file",
      extracted_text: "report text",
      original_text: "",
      file_path: "C:/tmp/report.pdf",
      created_at: "2026-05-06T12:00:00Z",
      updated_at: "2026-05-06T12:00:00Z",
      status: "pending",
      importance: "normal",
      error_message: null,
    };
    vi.mocked(invoke).mockResolvedValue(backendItem);

    const item = await createFileItem("C:/tmp/report.pdf");

    expect(invoke).toHaveBeenCalledWith("create_file_item", { path: "C:/tmp/report.pdf" });
    expect(item).toMatchObject({
      id: "file-1",
      sourceType: "file",
      sourceLabel: "report.pdf",
      filePath: "C:/tmp/report.pdf",
      tags: [],
      todos: [],
      reminders: [],
    });
  });
});

describe("validateWatchFolder", () => {
  it("invokes the backend watched folder validation command", async () => {
    vi.mocked(invoke).mockResolvedValue("C:/Users/PC/Inbox");

    await expect(validateWatchFolder(" C:/Users/PC/Inbox ")).resolves.toBe("C:/Users/PC/Inbox");

    expect(invoke).toHaveBeenCalledWith("validate_watch_folder", {
      path: " C:/Users/PC/Inbox ",
    });
  });
});

describe("previewNotification", () => {
  it("invokes the backend notification preview command", async () => {
    vi.mocked(invoke).mockResolvedValue(undefined);

    await previewNotification("AI Inbox: Tonight", "Reply to the customer");

    expect(invoke).toHaveBeenCalledWith("preview_notification", {
      title: "AI Inbox: Tonight",
      body: "Reply to the customer",
    });
  });
});
