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
  archivedAt: string | null;
  deletedAt: string | null;
  processedAt: string | null;
  processingAttempts: number;
  lastProcessedAt: string | null;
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

export interface ImportMetadata {
  id: string;
  itemId: string;
  sourceKind: string;
  path: string | null;
  fileName: string | null;
  extension: string | null;
  sizeBytes: number | null;
  modifiedAt: string | null;
  contentHash: string | null;
  importedAt: string;
  duplicateOfItemId: string | null;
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
  archived_at?: string | null;
  deleted_at?: string | null;
  processed_at?: string | null;
  processing_attempts?: number;
  last_processed_at?: string | null;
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

export interface BackendImportMetadata {
  id: string;
  item_id: string;
  source_kind: string;
  path: string | null;
  file_name: string | null;
  extension: string | null;
  size_bytes: number | null;
  modified_at: string | null;
  content_hash: string | null;
  imported_at: string;
  duplicate_of_item_id: string | null;
}

export interface FolderIngestResult {
  items: InboxItem[];
  failedCount: number;
}

export interface BackendWatchedFolder {
  id: string;
  path: string;
  enabled: boolean;
  last_scan_at: string | null;
  last_error: string | null;
  imported_count: number;
  failed_count: number;
  duplicate_count: number;
  created_at: string;
  updated_at: string;
}

export interface WatchedFolder {
  id: string;
  path: string;
  enabled: boolean;
  lastScanAt: string | null;
  lastError: string | null;
  importedCount: number;
  failedCount: number;
  duplicateCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendSavedAssistantAction {
  id: string;
  title: string;
  description: string;
  action_kind: string;
  prompt_template: string;
  default_scope: string;
  requires_provider: boolean;
  created_at: string;
  updated_at: string;
}

export interface SavedAssistantAction {
  id: string;
  title: string;
  description: string;
  actionKind: string;
  promptTemplate: string;
  defaultScope: string;
  requiresProvider: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackendAssistantActionHistoryEntry {
  id: string;
  action_kind: string;
  scope: string;
  input_preview: string;
  result_preview: string;
  item_ids: string[];
  status: string;
  error_message: string | null;
  created_at: string;
}

export interface AssistantActionHistoryEntry {
  id: string;
  actionKind: string;
  scope: string;
  inputPreview: string;
  resultPreview: string;
  itemIds: string[];
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

export interface BackendWatchedFolderScanResult {
  folder: BackendWatchedFolder;
  items: BackendInboxItem[];
  imported_count: number;
  failed_count: number;
  duplicate_count: number;
}

export interface WatchedFolderScanResult {
  folder: WatchedFolder;
  items: InboxItem[];
  importedCount: number;
  failedCount: number;
  duplicateCount: number;
}

export interface UpdateWatchedFolderInput {
  folderId: string;
  enabled: boolean;
}

export interface BackendProcessingBatchResult {
  processed_count: number;
  failed_count: number;
  items: BackendHydratedInboxItem[];
}

export interface ProcessingBatchResult {
  processedCount: number;
  failedCount: number;
  items: InboxItem[];
}

export interface UpdateItemInput {
  itemId: string;
  title?: string;
  summary?: string;
}

export interface CreateReminderInput {
  itemId: string;
  text: string;
  remindAt: string;
}

export interface BackendDueReminder {
  reminder: {
    id: string;
    item_id?: string;
    itemId?: string;
    text: string;
    remind_at?: string | null;
    remindAt?: string | null;
    status: "scheduled" | "sent" | "cancelled";
  };
  item: BackendInboxItem;
}

export interface DueReminder {
  reminder: Reminder;
  item: InboxItem;
}

export type ProviderMode = "basic" | "open_ai_compatible" | "ollama";

export interface AppSettings {
  providerMode: ProviderMode;
  baseUrl: string | null;
  model: string | null;
  localOnly: boolean;
  sendForEnrichment: boolean;
}

export interface BackendAppSettings {
  provider_mode: ProviderMode;
  base_url: string | null;
  model: string | null;
  local_only: boolean;
  send_for_enrichment: boolean;
}

export interface ProviderTestRequest {
  apiKey?: string;
}

export interface BackendProviderTestRequest {
  api_key?: string;
}

export interface ProviderTestResult {
  status: string;
  mode: ProviderMode;
  model: string | null;
  message: string;
}

export interface BackendProviderTestResult {
  status: string;
  mode: ProviderMode;
  model: string | null;
  message: string;
}

export interface AssistantActionRequest {
  action: string;
  text?: string;
  itemId?: string;
  query?: string;
  apiKey?: string;
}

export interface BackendAssistantActionRequest {
  action: string;
  text?: string;
  item_id?: string;
  query?: string;
  api_key?: string;
}

export interface AssistantActionResponse {
  title: string;
  body: string;
  itemIds: string[];
}

export interface BackendAssistantActionResponse {
  title: string;
  body: string;
  item_ids: string[];
}

export type AssistantActionKind =
  | "clean_text"
  | "summarize_text"
  | "rewrite_text"
  | "translate_zh"
  | "translate_en"
  | "extract_todos"
  | "extract_reminders"
  | "search"
  | "summarize_today"
  | "summarize_items"
  | "apply_tags"
  | "archive_items"
  | "retry_items";

export type AssistantActionScopeKind =
  | "typed_input"
  | "clipboard"
  | "current_item"
  | "selected_items"
  | "today"
  | "all_active";

export interface AssistantActionScope {
  kind: AssistantActionScopeKind;
  text?: string;
  itemId?: string;
  itemIds: string[];
  query?: string;
}

export interface BackendAssistantActionScope {
  kind: AssistantActionScopeKind;
  text?: string;
  item_id?: string;
  item_ids: string[];
  query?: string;
}

export interface AssistantActionProposal {
  id: string;
  kind: string;
  label: string;
  payloadJson: string;
}

export interface BackendAssistantActionProposal {
  id: string;
  kind: string;
  label: string;
  payload_json: string;
}

export interface AssistantActionResult {
  title: string;
  body: string;
  itemIds: string[];
  proposals: AssistantActionProposal[];
  providerUsed: boolean;
}

export interface BackendAssistantActionResult {
  title: string;
  body: string;
  item_ids: string[];
  proposals: BackendAssistantActionProposal[];
  provider_used: boolean;
}

export interface RunAssistantActionV2Input {
  actionKind: AssistantActionKind;
  scope: AssistantActionScope;
  apiKey?: string;
}

export interface BackendRunAssistantActionV2Input {
  action_kind: AssistantActionKind;
  scope: BackendAssistantActionScope;
  api_key?: string;
}

export interface ApplyAssistantProposalInput {
  kind: string;
  payloadJson: string;
  confirmed: boolean;
}

export interface BackendApplyAssistantProposalInput {
  kind: string;
  payload_json: string;
  confirmed: boolean;
}
