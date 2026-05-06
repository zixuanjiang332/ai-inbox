use thiserror::Error;

pub type AppResult<T> = Result<T, AppError>;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("file system error: {0}")]
    Io(#[from] std::io::Error),
    #[error("invalid request: {0}")]
    InvalidRequest(String),
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(self.user_message())
    }
}

impl AppError {
    pub fn user_message(&self) -> &str {
        match self {
            AppError::Database(_) => "The local database could not complete the request.",
            AppError::Io(_) => "The file system could not complete the request.",
            AppError::InvalidRequest(message) => message,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_database_errors_as_ui_safe_message() {
        let error = AppError::Database(rusqlite::Error::InvalidQuery);

        let serialized = serde_json::to_string(&error).unwrap();

        assert_eq!(
            serialized,
            "\"The local database could not complete the request.\""
        );
    }

    #[test]
    fn keeps_validation_errors_specific_for_users() {
        let error = AppError::InvalidRequest("Captured text cannot be empty".to_string());

        assert_eq!(error.user_message(), "Captured text cannot be empty");
    }
}
