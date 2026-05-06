use std::path::PathBuf;

pub fn normalize_watch_path(path: &str) -> Result<PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        Err("Watch folder path cannot be empty".to_string())
    } else {
        Ok(PathBuf::from(trimmed))
    }
}

pub fn scan_folder_once(path: &std::path::Path) -> std::io::Result<Vec<std::path::PathBuf>> {
    let mut files = Vec::new();
    for entry in std::fs::read_dir(path)? {
        let entry = entry?;
        let entry_path = entry.path();
        if entry_path.is_file() {
            files.push(entry_path);
        }
    }
    files.sort();
    Ok(files)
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

    #[test]
    fn scans_files_in_watch_folder() {
        let dir = std::env::temp_dir().join(format!(
            "ai-inbox-watch-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        let file_path = dir.join("message.txt");
        std::fs::write(&file_path, "hello").unwrap();

        let files = scan_folder_once(&dir).unwrap();
        assert!(files.iter().any(|path| path.ends_with("message.txt")));

        std::fs::remove_file(file_path).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }
}
