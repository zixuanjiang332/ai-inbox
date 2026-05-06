import { invoke } from "@tauri-apps/api/core";
import type { BackendInboxItem, CreateTextItemRequest, InboxItem } from "./types";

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

export async function previewNotification(title: string, body: string): Promise<void> {
  await invoke("preview_notification", { title, body });
}

export async function listItems(): Promise<InboxItem[]> {
  const items = await invoke<BackendInboxItem[]>("list_items");
  return items.map(fromBackendItem);
}

export async function processItem(itemId: string): Promise<InboxItem> {
  const item = await invoke<BackendInboxItem>("process_item", { itemId });
  return fromBackendItem(item);
}
