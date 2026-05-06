use std::path::PathBuf;

pub fn normalize_watch_path(path: &str) -> Result<PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        Err("Watch folder path cannot be empty".to_string())
    } else {
        Ok(PathBuf::from(trimmed))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn rejects_empty_watch_path() {
        assert_eq!(
            normalize_watch_path(" \n\t ").unwrap_err(),
            "Watch folder path cannot be empty"
        );
    }

    #[test]
    fn accepts_non_empty_watch_path() {
        assert_eq!(
            normalize_watch_path("  C:/Users/PC/Inbox  ").unwrap(),
            PathBuf::from("C:/Users/PC/Inbox")
        );
    }
}
