use std::path::PathBuf;

pub fn normalize_watch_path(path: &str) -> Result<PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        Err("Watch folder path cannot be empty".to_string())
    } else {
        Ok(PathBuf::from(normalize_path_text(trimmed)))
    }
}

fn normalize_path_text(path: &str) -> String {
    let path = path.replace('\\', "/");
    let (prefix, rest, absolute, minimum_components) = split_path_prefix(&path);
    let mut components: Vec<&str> = Vec::new();

    for component in rest.split('/') {
        match component {
            "" | "." => {}
            ".." => {
                if components.len() > minimum_components
                    && components.last().is_some_and(|last| *last != "..")
                {
                    components.pop();
                } else if !absolute {
                    components.push(component);
                }
            }
            _ => components.push(component),
        }
    }

    let mut normalized = String::new();
    normalized.push_str(prefix);
    if absolute {
        normalized.push('/');
    }
    if !components.is_empty() {
        if !normalized.is_empty() && !normalized.ends_with('/') {
            normalized.push('/');
        }
        normalized.push_str(&components.join("/"));
    }
    if normalized.is_empty() {
        normalized.push('.');
    }

    #[cfg(windows)]
    {
        normalized = normalized.to_lowercase();
    }

    normalized
}

fn split_path_prefix(path: &str) -> (&str, &str, bool, usize) {
    if path.starts_with("//") {
        return ("//", &path[2..], false, 2);
    }

    let bytes = path.as_bytes();
    if bytes.len() >= 2 && bytes[1] == b':' && bytes[0].is_ascii_alphabetic() {
        let rest = &path[2..];
        return (
            &path[..2],
            rest.trim_start_matches('/'),
            rest.starts_with('/'),
            0,
        );
    }

    if path.starts_with('/') {
        ("", path.trim_start_matches('/'), true, 0)
    } else {
        ("", path, false, 0)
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
        #[cfg(windows)]
        let expected = PathBuf::from("c:/users/pc/inbox");
        #[cfg(not(windows))]
        let expected = PathBuf::from("C:/Users/PC/Inbox");

        assert_eq!(
            normalize_watch_path("  C:/Users/PC/Inbox  ").unwrap(),
            expected
        );
    }

    #[cfg(windows)]
    #[test]
    fn normalizes_windows_watch_path_variants_for_storage() {
        let normalized = normalize_watch_path(" C:/Users/PC/./Inbox/ ").unwrap();

        assert_eq!(
            normalized,
            normalize_watch_path("C:\\Users\\PC\\Inbox").unwrap()
        );
        assert_eq!(
            normalized,
            normalize_watch_path("c:/users/pc/inbox").unwrap()
        );
        assert_eq!(normalized.display().to_string(), "c:/users/pc/inbox");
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
