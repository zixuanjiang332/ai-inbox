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

export interface CreateTextItemRequest {
  text: string;
  sourceType: "manual_text" | "clipboard" | "notification_text";
  sourceLabel?: string;
}
