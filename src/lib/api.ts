import { invoke } from "@tauri-apps/api/core";
import type {
  BackendFolderIngestResult,
  BackendHydratedInboxItem,
  BackendInboxItem,
  CreateTextItemRequest,
  FolderIngestResult,
  InboxItem,
} from "./types";

interface BackendCreateTextItemRequest {
  text: string;
  source_type: CreateTextItemRequest["sourceType"];
  source_label: string | null;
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
    tags: [],
    todos: [],
    reminders: [],
  };
}

export function fromBackendHydratedItem(item: BackendHydratedInboxItem): InboxItem {
  return {
    ...fromBackendItem(item),
    tags: item.tags,
    todos: item.todos.map((todo) => ({
      id: todo.id,
      itemId: todo.item_id,
      text: todo.text,
      completed: todo.completed,
      dueAt: todo.due_at,
      createdAt: todo.created_at,
    })),
    reminders: item.reminders.map((reminder) => ({
      id: reminder.id,
      itemId: reminder.item_id,
      text: reminder.text,
      remindAt: reminder.remind_at ?? "",
      status: reminder.status,
    })),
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
