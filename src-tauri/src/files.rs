use crate::models::ImportMetadata;
use chrono::Utc;
use std::path::Path;
use uuid::Uuid;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileMetadata {
    pub file_name: String,
    pub extension: Option<String>,
    pub size_bytes: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileDetails {
    pub path: String,
    pub name: String,
    pub extension: Option<String>,
    pub size_bytes: i64,
    pub modified_at: Option<String>,
}

pub fn read_file_metadata(path: &Path) -> std::io::Result<FileMetadata> {
    let metadata = std::fs::metadata(path)?;
    if !metadata.is_file() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "path is not a file",
        ));
    }

    let file_name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Unknown file".to_string());
    let extension = path
        .extension()
        .map(|extension| extension.to_string_lossy().into_owned());

    Ok(FileMetadata {
        file_name,
        extension,
        size_bytes: metadata.len(),
    })
}

pub fn read_file_details(path: &Path) -> std::io::Result<FileDetails> {
    let metadata = std::fs::metadata(path)?;
    if !metadata.is_file() {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "path is not a file",
        ));
    }

    let name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Unknown file".to_string());
    let extension = path
        .extension()
        .map(|extension| extension.to_string_lossy().into_owned());
    let modified_at = metadata
        .modified()
        .ok()
        .map(|modified| chrono::DateTime::<Utc>::from(modified).to_rfc3339());

    Ok(FileDetails {
        path: path.display().to_string(),
        name,
        extension,
        size_bytes: i64::try_from(metadata.len()).unwrap_or(i64::MAX),
        modified_at,
    })
}

pub fn text_for_file_capture(path: &Path) -> std::io::Result<String> {
    let metadata = read_file_metadata(path)?;
    Ok(format!(
        "File name: {}\nExtension: {}\nSize bytes: {}\nPath: {}",
        metadata.file_name,
        metadata.extension.unwrap_or_else(|| "none".to_string()),
        metadata.size_bytes,
        path.display()
    ))
}

pub fn content_hash(bytes: &[u8]) -> String {
    use sha2::{Digest, Sha256};
    let digest = Sha256::digest(bytes);
    format!("{digest:x}")
}

pub fn content_hash_for_file(path: &Path) -> std::io::Result<String> {
    let bytes = std::fs::read(path)?;
    Ok(content_hash(&bytes))
}

pub fn import_metadata_from_details(
    item_id: &str,
    details: &FileDetails,
    content_hash: Option<String>,
) -> ImportMetadata {
    ImportMetadata {
        id: Uuid::new_v4().to_string(),
        item_id: item_id.to_string(),
        source_kind: "file".to_string(),
        path: Some(details.path.clone()),
        file_name: Some(details.name.clone()),
        extension: details.extension.clone(),
        size_bytes: Some(details.size_bytes),
        modified_at: details.modified_at.clone(),
        content_hash,
        imported_at: Utc::now().to_rfc3339(),
        duplicate_of_item_id: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn reads_file_name_extension_and_size() {
        let path = std::env::temp_dir().join(format!(
            "ai-inbox-file-test-{}-{}.txt",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut file = std::fs::File::create(&path).unwrap();
        write!(file, "hello").unwrap();
        drop(file);

        let metadata = read_file_metadata(&path).unwrap();
        assert_eq!(
            metadata.file_name,
            path.file_name().unwrap().to_string_lossy().into_owned()
        );
        assert_eq!(metadata.extension, Some("txt".to_string()));
        assert_eq!(metadata.size_bytes, 5);

        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn computes_stable_hash_for_file_bytes() {
        assert_eq!(content_hash(b"hello"), content_hash(b"hello"));
        assert_ne!(content_hash(b"hello"), content_hash(b"world"));
    }

    #[test]
    fn content_hash_for_file_reports_read_errors() {
        let path = std::env::temp_dir().join(format!(
            "ai-inbox-missing-hash-file-{}-{}.txt",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));

        let error = content_hash_for_file(&path).unwrap_err();

        assert_eq!(error.kind(), std::io::ErrorKind::NotFound);
    }

    #[test]
    fn builds_import_metadata_from_file_details() {
        let details = FileDetails {
            path: "C:/tmp/report.txt".to_string(),
            name: "report.txt".to_string(),
            extension: Some("txt".to_string()),
            size_bytes: 12,
            modified_at: Some("2026-05-07T10:00:00Z".to_string()),
        };
        let metadata = import_metadata_from_details("item-1", &details, Some("hash-a".to_string()));
        assert_eq!(metadata.file_name.as_deref(), Some("report.txt"));
        assert_eq!(metadata.content_hash.as_deref(), Some("hash-a"));
    }
}
