export type SourceType =
  | "manual_text"
  | "clipboard"
  | "file"
  | "image"
  | "screenshot"
  | "watched_folder"
  | "notification_text";

export type ProcessingStatus = "pending" | "processing" | "processed" | "failed";

export type Importance = "low" | "normal" | "high";

export interface InboxItem {
  id: string;
  sourceType: SourceType;
  sourceLabel: string;
  title: string;
  summary: string;
  extractedText: string;
  originalText: string;
  filePath: string | null;
  createdAt: string;
  updatedAt: string;
  status: ProcessingStatus;
  importance: Importance;
  errorMessage: string | null;
  tags: Tag[];
  todos: Todo[];
  reminders: Reminder[];
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Todo {
  id: string;
  itemId: string;
  text: string;
  completed: boolean;
  dueAt: string | null;
  createdAt: string;
}

export interface Reminder {
  id: string;
  itemId: string;
  text: string;
  remindAt: string;
  status: "scheduled" | "sent" | "cancelled";
}

export type ReminderPreset = "thirty-minutes" | "tonight" | "tomorrow-morning";

export interface CreateTextItemRequest {
  text: string;
  sourceType: "manual_text" | "clipboard" | "image" | "notification_text";
  sourceLabel?: string;
}

export interface BackendInboxItem {
  id: string;
  source_type: SourceType;
  source_label: string;
  title: string;
  summary: string;
  extracted_text: string;
  original_text: string;
  file_path: string | null;
  created_at: string;
  updated_at: string;
  status: ProcessingStatus;
  importance: Importance;
  error_message: string | null;
}

export interface BackendHydratedInboxItem extends BackendInboxItem {
  tags: Tag[];
  todos: Array<{
    id: string;
    item_id: string;
    text: string;
    completed: boolean;
    due_at: string | null;
    created_at: string;
  }>;
  reminders: Array<{
    id: string;
    item_id: string;
    text: string;
    remind_at: string | null;
    status: "scheduled" | "sent" | "cancelled";
  }>;
}

export interface BackendFolderIngestResult {
  items: BackendInboxItem[];
  failed_count: number;
}

export interface FolderIngestResult {
  items: InboxItem[];
  failedCount: number;
}
