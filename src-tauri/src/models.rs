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
