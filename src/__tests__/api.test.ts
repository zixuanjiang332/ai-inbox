import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import {
  addWatchedFolder,
  createFileItem,
  createReminder,
  fromBackendHydratedItem,
  getSettings,
  ingestFolderOnce,
  deleteAssistantAction,
  listAssistantActionHistory,
  listSavedAssistantActions,
  listWatchedFolders,
  listImportMetadata,
  listDueReminders,
  listHydratedItems,
  markReminderSent,
  previewNotification,
  processAllPending,
  removeWatchedFolder,
  processHydratedItem,
  retryFailedItems,
  applyAssistantProposal,
  runAssistantActionV2,
  runAssistantAction,
  searchItems,
  saveSettings,
  saveAssistantAction,
  scanAllWatchedFolders,
  scanWatchedFolder,
  testProvider,
  updateItem,
  updateTodo,
  updateWatchedFolder,
  validateWatchFolder,
} from "../lib/api";
import type { BackendHydratedInboxItem, BackendInboxItem } from "../lib/types";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(invoke).mockReset();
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
      archived_at: null,
      deleted_at: null,
      processed_at: null,
      processing_attempts: 0,
      last_processed_at: null,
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
      archived_at: null,
      deleted_at: null,
      processed_at: null,
      processing_attempts: 0,
      last_processed_at: null,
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

describe("persisted watched folders", () => {
  const backendFolder = {
    id: "folder-1",
    path: "C:/Users/PC/Inbox",
    enabled: true,
    last_scan_at: "2026-05-07T10:00:00Z",
    last_error: null,
    imported_count: 2,
    failed_count: 1,
    duplicate_count: 3,
    created_at: "2026-05-07T09:00:00Z",
    updated_at: "2026-05-07T10:00:00Z",
  };

  it("maps watched folder CRUD commands", async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce([backendFolder])
      .mockResolvedValueOnce(backendFolder)
      .mockResolvedValueOnce({ ...backendFolder, enabled: false })
      .mockResolvedValueOnce(undefined);

    await expect(listWatchedFolders()).resolves.toEqual([
      expect.objectContaining({
        id: "folder-1",
        lastScanAt: "2026-05-07T10:00:00Z",
        duplicateCount: 3,
      }),
    ]);
    expect(invoke).toHaveBeenCalledWith("list_watched_folders");

    await expect(addWatchedFolder("C:/Users/PC/Inbox")).resolves.toMatchObject({
      id: "folder-1",
    });
    expect(invoke).toHaveBeenCalledWith("add_watched_folder", { path: "C:/Users/PC/Inbox" });

    await expect(
      updateWatchedFolder({ folderId: "folder-1", enabled: false }),
    ).resolves.toMatchObject({ enabled: false });
    expect(invoke).toHaveBeenCalledWith("update_watched_folder", {
      folderId: "folder-1",
      enabled: false,
    });

    await removeWatchedFolder("folder-1");
    expect(invoke).toHaveBeenCalledWith("remove_watched_folder", { folderId: "folder-1" });
  });

  it("maps watched folder scan commands", async () => {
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
      archived_at: null,
      deleted_at: null,
      processed_at: null,
      processing_attempts: 0,
      last_processed_at: null,
    };
    const scanResult = {
      folder: backendFolder,
      items: [backendItem],
      imported_count: 1,
      failed_count: 0,
      duplicate_count: 1,
    };
    vi.mocked(invoke).mockResolvedValueOnce(scanResult).mockResolvedValueOnce([scanResult]);

    await expect(scanWatchedFolder("folder-1")).resolves.toMatchObject({
      importedCount: 1,
      duplicateCount: 1,
      items: [{ id: "file-1", filePath: "C:/tmp/message.txt" }],
    });
    expect(invoke).toHaveBeenCalledWith("scan_watched_folder", { folderId: "folder-1" });

    await expect(scanAllWatchedFolders()).resolves.toEqual([
      expect.objectContaining({ importedCount: 1 }),
    ]);
    expect(invoke).toHaveBeenCalledWith("scan_all_watched_folders");
  });
});

describe("saved assistant actions", () => {
  const backendAction = {
    id: "action-1",
    title: "Meeting notes",
    description: "Summarize meeting notes",
    action_kind: "summarize_text",
    prompt_template: "Summarize {{input}}",
    default_scope: "typed_input",
    requires_provider: false,
    created_at: "2026-05-07T10:00:00Z",
    updated_at: "2026-05-07T10:00:00Z",
  };

  it("maps saved assistant action commands", async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce([backendAction])
      .mockResolvedValueOnce(backendAction)
      .mockResolvedValueOnce(undefined);

    await expect(listSavedAssistantActions()).resolves.toEqual([
      expect.objectContaining({
        id: "action-1",
        actionKind: "summarize_text",
        promptTemplate: "Summarize {{input}}",
        requiresProvider: false,
      }),
    ]);
    expect(invoke).toHaveBeenCalledWith("list_saved_assistant_actions");

    await expect(
      saveAssistantAction({
        id: "action-1",
        title: "Meeting notes",
        description: "Summarize meeting notes",
        actionKind: "summarize_text",
        promptTemplate: "Summarize {{input}}",
        defaultScope: "typed_input",
        requiresProvider: false,
        createdAt: "2026-05-07T10:00:00Z",
        updatedAt: "2026-05-07T10:00:00Z",
      }),
    ).resolves.toMatchObject({ title: "Meeting notes" });
    expect(invoke).toHaveBeenCalledWith("save_assistant_action", {
      action: backendAction,
    });

    await deleteAssistantAction("action-1");
    expect(invoke).toHaveBeenCalledWith("delete_assistant_action", { actionId: "action-1" });
  });

  it("maps assistant action history rows", async () => {
    vi.mocked(invoke).mockResolvedValue([
      {
        id: "history-1",
        action_kind: "summarize_text",
        scope: "selected_items",
        input_preview: "Meeting transcript",
        result_preview: "Follow up with finance",
        item_ids: ["item-1", "item-2"],
        status: "success",
        error_message: null,
        created_at: "2026-05-07T10:00:00Z",
      },
    ]);

    await expect(listAssistantActionHistory(20)).resolves.toEqual([
      expect.objectContaining({
        actionKind: "summarize_text",
        itemIds: ["item-1", "item-2"],
        status: "success",
      }),
    ]);
    expect(invoke).toHaveBeenCalledWith("list_assistant_action_history", { limit: 20 });
  });

  it("uses empty assistant resources during browser preview without Tauri IPC", async () => {
    vi.mocked(invoke).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    await expect(listSavedAssistantActions()).resolves.toEqual([]);
    await expect(listAssistantActionHistory(8)).resolves.toEqual([]);
  });
});

describe("listImportMetadata", () => {
  it("maps import metadata from backend rows", async () => {
    vi.mocked(invoke).mockResolvedValue([
      {
        id: "meta-1",
        item_id: "item-1",
        source_kind: "file",
        path: "C:/tmp/report.txt",
        file_name: "report.txt",
        extension: "txt",
        size_bytes: 12,
        modified_at: "2026-05-07T10:00:00Z",
        content_hash: "hash-a",
        imported_at: "2026-05-07T10:01:00Z",
        duplicate_of_item_id: null,
      },
    ]);

    await expect(listImportMetadata("item-1")).resolves.toEqual([
      expect.objectContaining({ itemId: "item-1", fileName: "report.txt" }),
    ]);
    expect(invoke).toHaveBeenCalledWith("list_import_metadata", { itemId: "item-1" });
  });

  it("uses empty import metadata during browser preview without Tauri IPC", async () => {
    vi.mocked(invoke).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    await expect(listImportMetadata("item-1")).resolves.toEqual([]);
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
    archived_at: null,
    deleted_at: null,
    processed_at: "2026-05-06T12:01:00Z",
    processing_attempts: 1,
    last_processed_at: "2026-05-06T12:01:00Z",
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
      processedAt: "2026-05-06T12:01:00Z",
      processingAttempts: 1,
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

  it("invokes batch processing commands and maps their results", async () => {
    vi.mocked(invoke).mockResolvedValue({
      processed_count: 1,
      failed_count: 0,
      items: [hydratedItem],
    });

    await expect(processAllPending()).resolves.toMatchObject({
      processedCount: 1,
      failedCount: 0,
      items: [{ id: "item-1" }],
    });
    expect(invoke).toHaveBeenCalledWith("process_all_pending");

    vi.mocked(invoke).mockClear();
    vi.mocked(invoke).mockResolvedValue({
      processed_count: 1,
      failed_count: 0,
      items: [hydratedItem],
    });

    await expect(retryFailedItems()).resolves.toMatchObject({ processedCount: 1 });
    expect(invoke).toHaveBeenCalledWith("retry_failed_items");
  });

  it("invokes item, todo, and reminder action commands", async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce(hydratedItem)
      .mockResolvedValueOnce({
        id: "todo-1",
        item_id: "item-1",
        text: "提交发票",
        completed: true,
        due_at: null,
        created_at: "2026-05-06T12:01:00Z",
      })
      .mockResolvedValueOnce({
        id: "reminder-2",
        item_id: "item-1",
        text: "Follow up",
        remind_at: "2026-05-07T10:00:00Z",
        status: "scheduled",
      });

    await updateItem({ itemId: "item-1", title: "New", summary: "Summary" });
    expect(invoke).toHaveBeenCalledWith("update_item", {
      input: { item_id: "item-1", title: "New", summary: "Summary" },
    });

    await updateTodo("todo-1", true);
    expect(invoke).toHaveBeenCalledWith("update_todo", {
      todoId: "todo-1",
      completed: true,
    });

    await createReminder({
      itemId: "item-1",
      text: "Follow up",
      remindAt: "2026-05-07T10:00:00Z",
    });
    expect(invoke).toHaveBeenCalledWith("create_reminder", {
      input: {
        item_id: "item-1",
        text: "Follow up",
        remind_at: "2026-05-07T10:00:00Z",
      },
    });
  });

  it("invokes due reminder, settings, and assistant commands", async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce([{ reminder: hydratedItem.reminders[0], item: hydratedItem }])
      .mockResolvedValueOnce(hydratedItem.reminders[0])
      .mockResolvedValueOnce({
        provider_mode: "basic",
        base_url: null,
        model: null,
        local_only: true,
        send_for_enrichment: false,
      })
      .mockResolvedValueOnce({
        provider_mode: "ollama",
        base_url: "http://localhost:11434/v1",
        model: "llama3.1",
        local_only: false,
        send_for_enrichment: true,
      })
      .mockResolvedValueOnce({
        title: "Clean text",
        body: "hello world",
        item_ids: [],
      });

    await listDueReminders("2026-05-07T10:00:00Z");
    expect(invoke).toHaveBeenCalledWith("list_due_reminders", {
      now: "2026-05-07T10:00:00Z",
    });

    await markReminderSent("reminder-1");
    expect(invoke).toHaveBeenCalledWith("mark_reminder_sent", { reminderId: "reminder-1" });

    await expect(getSettings()).resolves.toMatchObject({ providerMode: "basic" });
    await saveSettings({
      providerMode: "ollama",
      baseUrl: "http://localhost:11434/v1",
      model: "llama3.1",
      localOnly: false,
      sendForEnrichment: true,
    });
    expect(invoke).toHaveBeenCalledWith("save_settings", {
      settings: {
        provider_mode: "ollama",
        base_url: "http://localhost:11434/v1",
        model: "llama3.1",
        local_only: false,
        send_for_enrichment: true,
      },
    });

    await expect(
      runAssistantAction({ action: "clean_text", text: "hello\r\nworld" }),
    ).resolves.toMatchObject({ body: "hello world" });
    expect(invoke).toHaveBeenCalledWith("run_assistant_action", {
      input: { action: "clean_text", text: "hello\r\nworld" },
    });
  });

  it("invokes typed assistant actions and proposals", async () => {
    vi.mocked(invoke)
      .mockResolvedValueOnce({
        title: "Clean text",
        body: "hello world",
        item_ids: [],
        proposals: [
          {
            id: "proposal-1",
            kind: "create_card",
            label: "Save as card",
            payload_json: "{\"text\":\"hello world\"}",
          },
        ],
        provider_used: false,
      })
      .mockResolvedValueOnce({
        title: "Created card",
        body: "Saved hello world",
        item_ids: ["item-1"],
        proposals: [],
        provider_used: false,
      });

    await expect(
      runAssistantActionV2({
        actionKind: "clean_text",
        scope: { kind: "typed_input", text: "hello\r\nworld", itemIds: [] },
      }),
    ).resolves.toMatchObject({
      title: "Clean text",
      proposals: [{ kind: "create_card", payloadJson: "{\"text\":\"hello world\"}" }],
      providerUsed: false,
    });
    expect(invoke).toHaveBeenCalledWith("run_assistant_action_v2", {
      input: {
        action_kind: "clean_text",
        scope: { kind: "typed_input", text: "hello\r\nworld", item_ids: [] },
      },
    });

    await expect(
      applyAssistantProposal({
        kind: "create_card",
        payloadJson: "{\"text\":\"hello world\"}",
        confirmed: true,
      }),
    ).resolves.toMatchObject({ itemIds: ["item-1"] });
    expect(invoke).toHaveBeenCalledWith("apply_assistant_proposal", {
      input: {
        kind: "create_card",
        payload_json: "{\"text\":\"hello world\"}",
        confirmed: true,
      },
    });
  });

  it("runs local preview assistant actions when Tauri IPC is unavailable", async () => {
    vi.mocked(invoke).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    await expect(
      runAssistantActionV2({
        actionKind: "clean_text",
        scope: { kind: "typed_input", text: "hello\r\nworld", itemIds: [] },
      }),
    ).resolves.toMatchObject({
      title: "Preview command",
      body: "hello world",
      providerUsed: false,
    });
  });

  it("returns browser-preview fallbacks for passive settings and reminder reads", async () => {
    vi.mocked(invoke).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    await expect(listDueReminders("2026-05-07T10:00:00Z")).resolves.toEqual([]);
    await expect(getSettings()).resolves.toMatchObject({
      providerMode: "basic",
      localOnly: true,
    });
    await expect(
      saveSettings({
        providerMode: "ollama",
        baseUrl: "http://localhost:11434/v1",
        model: "llama3.1",
        localOnly: false,
        sendForEnrichment: true,
      }),
    ).resolves.toMatchObject({
      providerMode: "ollama",
      baseUrl: "http://localhost:11434/v1",
    });
  });

  it("invokes provider test with a session api key", async () => {
    vi.mocked(invoke).mockResolvedValue({
      status: "validated",
      mode: "open_ai_compatible",
      model: "gpt-4o-mini",
      message: "Configuration validated locally for gpt-4o-mini.",
    });

    await expect(testProvider({ apiKey: "session-key" })).resolves.toMatchObject({
      status: "validated",
      model: "gpt-4o-mini",
    });
    expect(invoke).toHaveBeenCalledWith("test_provider", {
      input: { api_key: "session-key" },
    });
  });
});
