import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  AssistantActionHistoryEntry,
  AssistantActionRequest,
  AssistantActionResponse,
  AssistantActionResult,
  ApplyAssistantProposalInput,
  BackendApplyAssistantProposalInput,
  BackendAssistantActionHistoryEntry,
  BackendAppSettings,
  BackendAssistantActionRequest,
  BackendAssistantActionResponse,
  BackendAssistantActionResult,
  BackendAssistantActionScope,
  BackendDueReminder,
  BackendFolderIngestResult,
  BackendHydratedInboxItem,
  BackendImportMetadata,
  BackendInboxItem,
  BackendProcessingBatchResult,
  BackendProviderTestRequest,
  BackendProviderTestResult,
  BackendRunAssistantActionV2Input,
  BackendSavedAssistantAction,
  BackendWatchedFolder,
  BackendWatchedFolderScanResult,
  CreateReminderInput,
  CreateTextItemRequest,
  DueReminder,
  FolderIngestResult,
  InboxItem,
  ImportMetadata,
  ProcessingBatchResult,
  ProviderTestRequest,
  ProviderTestResult,
  Reminder,
  RunAssistantActionV2Input,
  SavedAssistantAction,
  Todo,
  UpdateItemInput,
  UpdateWatchedFolderInput,
  WatchedFolder,
  WatchedFolderScanResult,
} from "./types";

interface BackendCreateTextItemRequest {
  text: string;
  source_type: CreateTextItemRequest["sourceType"];
  source_label: string | null;
}

const browserPreviewSettings: AppSettings = {
  providerMode: "basic",
  baseUrl: null,
  model: null,
  localOnly: true,
  sendForEnrichment: false,
};

function isBrowserPreviewInvokeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("reading 'invoke'") ||
    message.includes("__TAURI__") ||
    message.includes("Tauri invoke is unavailable")
  );
}

function previewUnavailable(message: string): Error {
  return new Error(message);
}

function previewAssistantResult(input: RunAssistantActionV2Input): AssistantActionResult {
  const text = input.scope.text ?? input.scope.query ?? "";
  const cleaned = text.replace(/\s+/g, " ").trim();
  const body =
    input.actionKind === "clean_text"
      ? cleaned
      : input.actionKind === "search"
        ? `Preview search for: ${cleaned}`
        : input.actionKind === "summarize_today"
          ? cleaned || "Preview today summary is available in the desktop app."
          : cleaned
            ? cleaned.slice(0, 240)
            : "Preview command is available in the desktop app.";

  return {
    title: "Preview command",
    body,
    itemIds: input.scope.itemIds,
    proposals: [],
    providerUsed: false,
  };
}

function fromBackendItem(item: BackendInboxItem): InboxItem {
  return {
    id: item.id,
    sourceType: item.source_type,
    sourceLabel: item.source_label,
    title: item.title,
    summary: item.summary,
    extractedText: item.extracted_text,
    originalText: item.original_text,
    filePath: item.file_path,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
    status: item.status,
    importance: item.importance,
    errorMessage: item.error_message,
    archivedAt: item.archived_at ?? null,
    deletedAt: item.deleted_at ?? null,
    processedAt: item.processed_at ?? null,
    processingAttempts: item.processing_attempts ?? 0,
    lastProcessedAt: item.last_processed_at ?? null,
    tags: [],
    todos: [],
    reminders: [],
  };
}

function fromBackendTodo(todo: BackendHydratedInboxItem["todos"][number]): Todo {
  return {
    id: todo.id,
    itemId: todo.item_id,
    text: todo.text,
    completed: todo.completed,
    dueAt: todo.due_at,
    createdAt: todo.created_at,
  };
}

function fromBackendReminder(
  reminder: BackendHydratedInboxItem["reminders"][number] | BackendDueReminder["reminder"],
): Reminder {
  const itemId =
    "item_id" in reminder && reminder.item_id
      ? reminder.item_id
      : "itemId" in reminder && reminder.itemId
        ? reminder.itemId
        : "";
  const remindAt =
    "remind_at" in reminder && reminder.remind_at != null
      ? reminder.remind_at
      : "remindAt" in reminder && reminder.remindAt != null
        ? reminder.remindAt
        : "";
  return {
    id: reminder.id,
    itemId,
    text: reminder.text,
    remindAt,
    status: reminder.status,
  };
}

export function fromBackendHydratedItem(item: BackendHydratedInboxItem): InboxItem {
  return {
    ...fromBackendItem(item),
    tags: item.tags,
    todos: item.todos.map(fromBackendTodo),
    reminders: item.reminders.map(fromBackendReminder),
  };
}

function fromBackendProcessingBatch(result: BackendProcessingBatchResult): ProcessingBatchResult {
  return {
    processedCount: result.processed_count,
    failedCount: result.failed_count,
    items: result.items.map(fromBackendHydratedItem),
  };
}

function fromBackendSettings(settings: BackendAppSettings): AppSettings {
  return {
    providerMode: settings.provider_mode,
    baseUrl: settings.base_url,
    model: settings.model,
    localOnly: settings.local_only,
    sendForEnrichment: settings.send_for_enrichment,
  };
}

function fromBackendImportMetadata(metadata: BackendImportMetadata): ImportMetadata {
  return {
    id: metadata.id,
    itemId: metadata.item_id,
    sourceKind: metadata.source_kind,
    path: metadata.path,
    fileName: metadata.file_name,
    extension: metadata.extension,
    sizeBytes: metadata.size_bytes,
    modifiedAt: metadata.modified_at,
    contentHash: metadata.content_hash,
    importedAt: metadata.imported_at,
    duplicateOfItemId: metadata.duplicate_of_item_id,
  };
}

function fromBackendWatchedFolder(folder: BackendWatchedFolder): WatchedFolder {
  return {
    id: folder.id,
    path: folder.path,
    enabled: folder.enabled,
    lastScanAt: folder.last_scan_at,
    lastError: folder.last_error,
    importedCount: folder.imported_count,
    failedCount: folder.failed_count,
    duplicateCount: folder.duplicate_count,
    createdAt: folder.created_at,
    updatedAt: folder.updated_at,
  };
}

function fromBackendSavedAssistantAction(
  action: BackendSavedAssistantAction,
): SavedAssistantAction {
  return {
    id: action.id,
    title: action.title,
    description: action.description,
    actionKind: action.action_kind,
    promptTemplate: action.prompt_template,
    defaultScope: action.default_scope,
    requiresProvider: action.requires_provider,
    createdAt: action.created_at,
    updatedAt: action.updated_at,
  };
}

function toBackendSavedAssistantAction(
  action: SavedAssistantAction,
): BackendSavedAssistantAction {
  return {
    id: action.id,
    title: action.title,
    description: action.description,
    action_kind: action.actionKind,
    prompt_template: action.promptTemplate,
    default_scope: action.defaultScope,
    requires_provider: action.requiresProvider,
    created_at: action.createdAt,
    updated_at: action.updatedAt,
  };
}

function fromBackendAssistantActionHistory(
  entry: BackendAssistantActionHistoryEntry,
): AssistantActionHistoryEntry {
  return {
    id: entry.id,
    actionKind: entry.action_kind,
    scope: entry.scope,
    inputPreview: entry.input_preview,
    resultPreview: entry.result_preview,
    itemIds: entry.item_ids,
    status: entry.status,
    errorMessage: entry.error_message,
    createdAt: entry.created_at,
  };
}

function fromBackendWatchedFolderScanResult(
  result: BackendWatchedFolderScanResult,
): WatchedFolderScanResult {
  return {
    folder: fromBackendWatchedFolder(result.folder),
    items: result.items.map(fromBackendItem),
    importedCount: result.imported_count,
    failedCount: result.failed_count,
    duplicateCount: result.duplicate_count,
  };
}

function toBackendSettings(settings: AppSettings): BackendAppSettings {
  return {
    provider_mode: settings.providerMode,
    base_url: settings.baseUrl,
    model: settings.model,
    local_only: settings.localOnly,
    send_for_enrichment: settings.sendForEnrichment,
  };
}

function toBackendAssistantAction(input: AssistantActionRequest): BackendAssistantActionRequest {
  return {
    action: input.action,
    ...(input.text !== undefined ? { text: input.text } : {}),
    ...(input.itemId !== undefined ? { item_id: input.itemId } : {}),
    ...(input.query !== undefined ? { query: input.query } : {}),
    ...(input.apiKey !== undefined ? { api_key: input.apiKey } : {}),
  };
}

function toBackendAssistantActionScope(
  scope: RunAssistantActionV2Input["scope"],
): BackendAssistantActionScope {
  return {
    kind: scope.kind,
    ...(scope.text !== undefined ? { text: scope.text } : {}),
    ...(scope.itemId !== undefined ? { item_id: scope.itemId } : {}),
    item_ids: scope.itemIds,
    ...(scope.query !== undefined ? { query: scope.query } : {}),
  };
}

function toBackendAssistantActionV2(
  input: RunAssistantActionV2Input,
): BackendRunAssistantActionV2Input {
  return {
    action_kind: input.actionKind,
    scope: toBackendAssistantActionScope(input.scope),
    ...(input.apiKey !== undefined ? { api_key: input.apiKey } : {}),
  };
}

function toBackendAssistantProposal(
  input: ApplyAssistantProposalInput,
): BackendApplyAssistantProposalInput {
  return {
    kind: input.kind,
    payload_json: input.payloadJson,
    confirmed: input.confirmed,
  };
}

function toBackendProviderTest(input: ProviderTestRequest): BackendProviderTestRequest {
  return {
    ...(input.apiKey !== undefined ? { api_key: input.apiKey } : {}),
  };
}

function fromBackendAssistantAction(
  response: BackendAssistantActionResponse,
): AssistantActionResponse {
  return {
    title: response.title,
    body: response.body,
    itemIds: response.item_ids,
  };
}

function fromBackendAssistantActionResult(
  response: BackendAssistantActionResult,
): AssistantActionResult {
  return {
    title: response.title,
    body: response.body,
    itemIds: response.item_ids,
    proposals: response.proposals.map((proposal) => ({
      id: proposal.id,
      kind: proposal.kind,
      label: proposal.label,
      payloadJson: proposal.payload_json,
    })),
    providerUsed: response.provider_used,
  };
}

export async function createTextItem(input: CreateTextItemRequest): Promise<InboxItem> {
  const backendInput: BackendCreateTextItemRequest = {
    text: input.text,
    source_type: input.sourceType,
    source_label: input.sourceLabel ?? null,
  };
  const item = await invoke<BackendInboxItem>("create_text_item", { input: backendInput });
  return fromBackendItem(item);
}

export async function createFileItem(path: string): Promise<InboxItem> {
  const item = await invoke<BackendInboxItem>("create_file_item", { path });
  return fromBackendItem(item);
}

export async function validateWatchFolder(path: string): Promise<string> {
  return invoke<string>("validate_watch_folder", { path });
}

export async function ingestFolderOnce(path: string): Promise<FolderIngestResult> {
  const result = await invoke<BackendFolderIngestResult>("ingest_folder_once", { path });
  return {
    items: result.items.map(fromBackendItem),
    failedCount: result.failed_count,
  };
}

export async function listImportMetadata(itemId: string): Promise<ImportMetadata[]> {
  try {
    const metadata = await invoke<BackendImportMetadata[]>("list_import_metadata", { itemId });
    return metadata.map(fromBackendImportMetadata);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function listWatchedFolders(): Promise<WatchedFolder[]> {
  try {
    const folders = await invoke<BackendWatchedFolder[]>("list_watched_folders");
    return folders.map(fromBackendWatchedFolder);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function listSavedAssistantActions(): Promise<SavedAssistantAction[]> {
  try {
    const actions = await invoke<BackendSavedAssistantAction[]>("list_saved_assistant_actions");
    return actions.map(fromBackendSavedAssistantAction);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function saveAssistantAction(
  action: SavedAssistantAction,
): Promise<SavedAssistantAction> {
  const saved = await invoke<BackendSavedAssistantAction>("save_assistant_action", {
    action: toBackendSavedAssistantAction(action),
  });
  return fromBackendSavedAssistantAction(saved);
}

export async function deleteAssistantAction(actionId: string): Promise<void> {
  await invoke("delete_assistant_action", { actionId });
}

export async function listAssistantActionHistory(
  limit: number,
): Promise<AssistantActionHistoryEntry[]> {
  try {
    const history = await invoke<BackendAssistantActionHistoryEntry[]>(
      "list_assistant_action_history",
      { limit },
    );
    return history.map(fromBackendAssistantActionHistory);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function addWatchedFolder(path: string): Promise<WatchedFolder> {
  try {
    const folder = await invoke<BackendWatchedFolder>("add_watched_folder", { path });
    return fromBackendWatchedFolder(folder);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      throw previewUnavailable("Watched folders are available in the desktop app.");
    }
    throw error;
  }
}

export async function updateWatchedFolder(
  input: UpdateWatchedFolderInput,
): Promise<WatchedFolder> {
  const folder = await invoke<BackendWatchedFolder>("update_watched_folder", {
    folderId: input.folderId,
    enabled: input.enabled,
  });
  return fromBackendWatchedFolder(folder);
}

export async function removeWatchedFolder(folderId: string): Promise<void> {
  await invoke("remove_watched_folder", { folderId });
}

export async function scanWatchedFolder(folderId: string): Promise<WatchedFolderScanResult> {
  const result = await invoke<BackendWatchedFolderScanResult>("scan_watched_folder", { folderId });
  return fromBackendWatchedFolderScanResult(result);
}

export async function scanAllWatchedFolders(): Promise<WatchedFolderScanResult[]> {
  try {
    const results = await invoke<BackendWatchedFolderScanResult[]>("scan_all_watched_folders");
    return results.map(fromBackendWatchedFolderScanResult);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function previewNotification(title: string, body: string): Promise<void> {
  await invoke("preview_notification", { title, body });
}

export async function listItems(): Promise<InboxItem[]> {
  const items = await invoke<BackendInboxItem[]>("list_items");
  return items.map(fromBackendItem);
}

export async function listHydratedItems(): Promise<InboxItem[]> {
  const items = await invoke<BackendHydratedInboxItem[]>("list_hydrated_items");
  return items.map(fromBackendHydratedItem);
}

export async function searchItems(query: string): Promise<InboxItem[]> {
  const items = await invoke<BackendHydratedInboxItem[]>("search_items", { query });
  return items.map(fromBackendHydratedItem);
}

export async function processItem(itemId: string): Promise<InboxItem> {
  const item = await invoke<BackendInboxItem>("process_item", { itemId });
  return fromBackendItem(item);
}

export async function processHydratedItem(itemId: string): Promise<InboxItem> {
  const item = await invoke<BackendHydratedInboxItem>("process_hydrated_item", { itemId });
  return fromBackendHydratedItem(item);
}

export async function processAllPending(): Promise<ProcessingBatchResult> {
  const result = await invoke<BackendProcessingBatchResult>("process_all_pending");
  return fromBackendProcessingBatch(result);
}

export async function retryFailedItems(): Promise<ProcessingBatchResult> {
  const result = await invoke<BackendProcessingBatchResult>("retry_failed_items");
  return fromBackendProcessingBatch(result);
}

export async function updateItem(input: UpdateItemInput): Promise<InboxItem> {
  const item = await invoke<BackendHydratedInboxItem>("update_item", {
    input: {
      item_id: input.itemId,
      title: input.title,
      summary: input.summary,
    },
  });
  return fromBackendHydratedItem(item);
}

export async function archiveItem(itemId: string): Promise<InboxItem> {
  const item = await invoke<BackendInboxItem>("archive_item", { itemId });
  return fromBackendItem(item);
}

export async function deleteItem(itemId: string): Promise<InboxItem> {
  const item = await invoke<BackendInboxItem>("delete_item", { itemId });
  return fromBackendItem(item);
}

export async function updateTodo(todoId: string, completed: boolean): Promise<Todo> {
  const todo = await invoke<BackendHydratedInboxItem["todos"][number]>("update_todo", {
    todoId,
    completed,
  });
  return fromBackendTodo(todo);
}

export async function createReminder(input: CreateReminderInput): Promise<Reminder> {
  const reminder = await invoke<BackendDueReminder["reminder"]>("create_reminder", {
    input: {
      item_id: input.itemId,
      text: input.text,
      remind_at: input.remindAt,
    },
  });
  return fromBackendReminder(reminder);
}

export async function snoozeReminder(reminderId: string, remindAt: string): Promise<Reminder> {
  const reminder = await invoke<BackendDueReminder["reminder"]>("snooze_reminder", {
    input: {
      reminder_id: reminderId,
      remind_at: remindAt,
    },
  });
  return fromBackendReminder(reminder);
}

export async function listDueReminders(now: string): Promise<DueReminder[]> {
  try {
    const reminders = await invoke<BackendDueReminder[]>("list_due_reminders", { now });
    return reminders.map((due) => ({
      reminder: fromBackendReminder(due.reminder),
      item: fromBackendItem(due.item),
    }));
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return [];
    }
    throw error;
  }
}

export async function markReminderSent(reminderId: string): Promise<Reminder> {
  const reminder = await invoke<BackendDueReminder["reminder"]>("mark_reminder_sent", {
    reminderId,
  });
  return fromBackendReminder(reminder);
}

export async function getSettings(): Promise<AppSettings> {
  try {
    const settings = await invoke<BackendAppSettings>("get_settings");
    return fromBackendSettings(settings);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return browserPreviewSettings;
    }
    throw error;
  }
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  try {
    const saved = await invoke<BackendAppSettings>("save_settings", {
      settings: toBackendSettings(settings),
    });
    return fromBackendSettings(saved);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return settings;
    }
    throw error;
  }
}

export async function testProvider(input: ProviderTestRequest): Promise<ProviderTestResult> {
  try {
    return await invoke<BackendProviderTestResult>("test_provider", {
      input: toBackendProviderTest(input),
    });
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return {
        status: "validated",
        mode: "basic",
        model: "local rules",
        message: "Browser preview is using local basic mode.",
      };
    }
    throw error;
  }
}

export async function runAssistantAction(
  input: AssistantActionRequest,
): Promise<AssistantActionResponse> {
  try {
    const response = await invoke<BackendAssistantActionResponse>("run_assistant_action", {
      input: toBackendAssistantAction(input),
    });
    return fromBackendAssistantAction(response);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      const body = (input.text ?? input.query ?? "").replace(/\s+/g, " ").trim();
      return {
        title: "Preview command",
        body: body || "Preview command is available in the desktop app.",
        itemIds: input.itemId ? [input.itemId] : [],
      };
    }
    throw error;
  }
}

export async function runAssistantActionV2(
  input: RunAssistantActionV2Input,
): Promise<AssistantActionResult> {
  try {
    const response = await invoke<BackendAssistantActionResult>("run_assistant_action_v2", {
      input: toBackendAssistantActionV2(input),
    });
    return fromBackendAssistantActionResult(response);
  } catch (error) {
    if (isBrowserPreviewInvokeError(error)) {
      return previewAssistantResult(input);
    }
    throw error;
  }
}

export async function applyAssistantProposal(
  input: ApplyAssistantProposalInput,
): Promise<AssistantActionResult> {
  const response = await invoke<BackendAssistantActionResult>("apply_assistant_proposal", {
    input: toBackendAssistantProposal(input),
  });
  return fromBackendAssistantActionResult(response);
}
