use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SourceType {
    ManualText,
    Clipboard,
    File,
    Image,
    Screenshot,
    WatchedFolder,
    NotificationText,
}

impl SourceType {
    pub fn as_str(&self) -> &'static str {
        match self {
            SourceType::ManualText => "manual_text",
            SourceType::Clipboard => "clipboard",
            SourceType::File => "file",
            SourceType::Image => "image",
            SourceType::Screenshot => "screenshot",
            SourceType::WatchedFolder => "watched_folder",
            SourceType::NotificationText => "notification_text",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateTextItem {
    pub text: String,
    pub source_type: SourceType,
    pub source_label: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InboxItem {
    pub id: String,
    pub source_type: SourceType,
    pub source_label: String,
    pub title: String,
    pub summary: String,
    pub extracted_text: String,
    pub original_text: String,
    pub file_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub status: String,
    pub importance: String,
    pub error_message: Option<String>,
    pub archived_at: Option<String>,
    pub deleted_at: Option<String>,
    pub processed_at: Option<String>,
    pub processing_attempts: i64,
    pub last_processed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TagRecord {
    pub id: String,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TodoRecord {
    pub id: String,
    pub item_id: String,
    pub text: String,
    pub completed: bool,
    pub due_at: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReminderRecord {
    pub id: String,
    pub item_id: String,
    pub text: String,
    pub remind_at: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ImportMetadata {
    pub id: String,
    pub item_id: String,
    pub source_kind: String,
    pub path: Option<String>,
    pub file_name: Option<String>,
    pub extension: Option<String>,
    pub size_bytes: Option<i64>,
    pub modified_at: Option<String>,
    pub content_hash: Option<String>,
    pub imported_at: String,
    pub duplicate_of_item_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WatchedFolder {
    pub id: String,
    pub path: String,
    pub enabled: bool,
    pub last_scan_at: Option<String>,
    pub last_error: Option<String>,
    pub imported_count: i64,
    pub failed_count: i64,
    pub duplicate_count: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchedFolderScanResult {
    pub folder: WatchedFolder,
    pub items: Vec<InboxItem>,
    pub imported_count: i64,
    pub failed_count: i64,
    pub duplicate_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HydratedInboxItem {
    #[serde(flatten)]
    pub item: InboxItem,
    pub tags: Vec<TagRecord>,
    pub todos: Vec<TodoRecord>,
    pub reminders: Vec<ReminderRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TodoSuggestion {
    pub text: String,
    pub due_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReminderSuggestion {
    pub text: String,
    pub remind_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Enrichment {
    pub title: String,
    pub summary: String,
    pub tags: Vec<String>,
    pub todos: Vec<TodoSuggestion>,
    pub reminders: Vec<ReminderSuggestion>,
    pub importance: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProviderMode {
    Basic,
    OpenAiCompatible,
    Ollama,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ProviderConfig {
    pub mode: ProviderMode,
    pub base_url: Option<String>,
    pub model: Option<String>,
    pub local_only: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AppSettings {
    pub provider_mode: ProviderMode,
    pub base_url: Option<String>,
    pub model: Option<String>,
    pub local_only: bool,
    pub send_for_enrichment: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            provider_mode: ProviderMode::Basic,
            base_url: None,
            model: None,
            local_only: true,
            send_for_enrichment: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ProviderTestRequest {
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ProviderTestResult {
    pub status: String,
    pub mode: ProviderMode,
    pub model: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DueReminder {
    pub reminder: ReminderRecord,
    pub item: InboxItem,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SavedAssistantAction {
    pub id: String,
    pub title: String,
    pub description: String,
    pub action_kind: String,
    pub prompt_template: String,
    pub default_scope: String,
    pub requires_provider: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AssistantActionHistoryEntry {
    pub id: String,
    pub action_kind: String,
    pub scope: String,
    pub input_preview: String,
    pub result_preview: String,
    pub item_ids: Vec<String>,
    pub status: String,
    pub error_message: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AssistantActionRequest {
    pub action: String,
    pub text: Option<String>,
    pub item_id: Option<String>,
    pub query: Option<String>,
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AssistantActionResponse {
    pub title: String,
    pub body: String,
    pub item_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AssistantActionKind {
    CleanText,
    SummarizeText,
    RewriteText,
    TranslateZh,
    TranslateEn,
    ExtractTodos,
    ExtractReminders,
    Search,
    SummarizeToday,
    SummarizeItems,
    ApplyTags,
    ArchiveItems,
    RetryItems,
}

impl AssistantActionKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            AssistantActionKind::CleanText => "clean_text",
            AssistantActionKind::SummarizeText => "summarize_text",
            AssistantActionKind::RewriteText => "rewrite_text",
            AssistantActionKind::TranslateZh => "translate_zh",
            AssistantActionKind::TranslateEn => "translate_en",
            AssistantActionKind::ExtractTodos => "extract_todos",
            AssistantActionKind::ExtractReminders => "extract_reminders",
            AssistantActionKind::Search => "search",
            AssistantActionKind::SummarizeToday => "summarize_today",
            AssistantActionKind::SummarizeItems => "summarize_items",
            AssistantActionKind::ApplyTags => "apply_tags",
            AssistantActionKind::ArchiveItems => "archive_items",
            AssistantActionKind::RetryItems => "retry_items",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AssistantActionScopeKind {
    TypedInput,
    Clipboard,
    CurrentItem,
    SelectedItems,
    Today,
    AllActive,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AssistantActionScope {
    pub kind: AssistantActionScopeKind,
    pub text: Option<String>,
    pub item_id: Option<String>,
    #[serde(default)]
    pub item_ids: Vec<String>,
    pub query: Option<String>,
}

impl AssistantActionScope {
    #[cfg(test)]
    pub fn typed_input(text: impl Into<String>) -> Self {
        Self {
            kind: AssistantActionScopeKind::TypedInput,
            text: Some(text.into()),
            item_id: None,
            item_ids: Vec::new(),
            query: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AssistantActionProposal {
    pub id: String,
    pub kind: String,
    pub label: String,
    pub payload_json: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AssistantActionResult {
    pub title: String,
    pub body: String,
    pub item_ids: Vec<String>,
    pub proposals: Vec<AssistantActionProposal>,
    pub provider_used: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RunAssistantActionV2Input {
    pub action_kind: AssistantActionKind,
    pub scope: AssistantActionScope,
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ApplyAssistantProposalInput {
    pub kind: String,
    pub payload_json: String,
    pub confirmed: bool,
}
