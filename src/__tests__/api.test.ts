import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  createFileItem,
  fromBackendHydratedItem,
  ingestFolderOnce,
  listHydratedItems,
  previewNotification,
  processHydratedItem,
  searchItems,
  validateWatchFolder,
} from "../lib/api";
import type { BackendHydratedInboxItem, BackendInboxItem } from "../lib/types";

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

describe("ingestFolderOnce", () => {
  it("invokes the backend folder ingestion command and maps imported items", async () => {
    const backendItem: BackendInboxItem = {
      id: "file-1",
      source_type: "file",
      source_label: "message.txt",
      title: "message.txt",
      summary: "Imported file",
      extracted_text: "hello",
      original_text: "",
      file_path: "C:/tmp/message.txt",
      created_at: "2026-05-06T12:00:00Z",
      updated_at: "2026-05-06T12:00:00Z",
      status: "pending",
      importance: "normal",
      error_message: null,
    };
    vi.mocked(invoke).mockResolvedValue({ items: [backendItem], failed_count: 1 });

    const result = await ingestFolderOnce("C:/tmp");

    expect(invoke).toHaveBeenCalledWith("ingest_folder_once", { path: "C:/tmp" });
    expect(result).toMatchObject({
      failedCount: 1,
      items: [
        {
          id: "file-1",
          sourceType: "file",
          sourceLabel: "message.txt",
          filePath: "C:/tmp/message.txt",
        },
      ],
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

describe("hydrated items", () => {
  const hydratedItem: BackendHydratedInboxItem = {
    id: "item-1",
    source_type: "manual_text",
    source_label: "Manual",
    title: "发票提醒",
    summary: "明天提交发票",
    extracted_text: "明天提醒我提交发票",
    original_text: "明天提醒我提交发票",
    file_path: null,
    created_at: "2026-05-06T12:00:00Z",
    updated_at: "2026-05-06T12:00:00Z",
    status: "processed",
    importance: "normal",
    error_message: null,
    tags: [{ id: "tag-财务", name: "财务", color: "#2563eb" }],
    todos: [
      {
        id: "todo-1",
        item_id: "item-1",
        text: "提交发票",
        completed: false,
        due_at: null,
        created_at: "2026-05-06T12:01:00Z",
      },
    ],
    reminders: [
      {
        id: "reminder-1",
        item_id: "item-1",
        text: "提交发票",
        remind_at: null,
        status: "scheduled",
      },
    ],
  };

  it("maps hydrated backend rows into frontend inbox items", () => {
    expect(fromBackendHydratedItem(hydratedItem)).toMatchObject({
      id: "item-1",
      sourceType: "manual_text",
      tags: [{ id: "tag-财务", name: "财务", color: "#2563eb" }],
      todos: [
        {
          id: "todo-1",
          itemId: "item-1",
          text: "提交发票",
          completed: false,
          dueAt: null,
          createdAt: "2026-05-06T12:01:00Z",
        },
      ],
      reminders: [
        {
          id: "reminder-1",
          itemId: "item-1",
          text: "提交发票",
          remindAt: "",
          status: "scheduled",
        },
      ],
    });
  });

  it("invokes hydrated list and search commands", async () => {
    vi.mocked(invoke).mockResolvedValue([hydratedItem]);

    await expect(listHydratedItems()).resolves.toHaveLength(1);
    expect(invoke).toHaveBeenCalledWith("list_hydrated_items");

    vi.mocked(invoke).mockClear();
    vi.mocked(invoke).mockResolvedValue([hydratedItem]);

    await expect(searchItems("发票")).resolves.toHaveLength(1);
    expect(invoke).toHaveBeenCalledWith("search_items", { query: "发票" });
  });

  it("invokes the hydrated processing command", async () => {
    vi.mocked(invoke).mockResolvedValue(hydratedItem);

    await expect(processHydratedItem("item-1")).resolves.toMatchObject({
      id: "item-1",
      tags: hydratedItem.tags,
      todos: [{ text: "提交发票" }],
    });

    expect(invoke).toHaveBeenCalledWith("process_hydrated_item", { itemId: "item-1" });
  });
});
