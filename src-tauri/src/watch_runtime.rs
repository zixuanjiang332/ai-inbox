use crate::db;
use crate::errors::AppResult;
use crate::models::{ImportMetadata, InboxItem};
use rusqlite::Connection;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ImportCandidateClassification {
    pub is_duplicate: bool,
    pub duplicate_of_item_id: Option<String>,
}

#[derive(Debug, Clone)]
pub struct PreparedImportCandidate {
    pub path: PathBuf,
    pub capture_text: String,
    pub metadata: ImportMetadata,
}

#[derive(Debug, Clone)]
pub struct ImportCandidateResult {
    pub item: Option<InboxItem>,
    pub duplicate_of_item_id: Option<String>,
}

pub fn classify_import_candidate(
    conn: &Connection,
    content_hash: Option<&str>,
    path: &str,
    size_bytes: Option<i64>,
    modified_at: Option<&str>,
) -> AppResult<ImportCandidateClassification> {
    if let Some(content_hash) = content_hash.filter(|hash| !hash.trim().is_empty()) {
        if let Some(existing) = db::find_import_by_hash(conn, content_hash)? {
            return Ok(ImportCandidateClassification {
                is_duplicate: true,
                duplicate_of_item_id: Some(existing.item_id),
            });
        }
        return Ok(ImportCandidateClassification {
            is_duplicate: false,
            duplicate_of_item_id: None,
        });
    }

    if let Some(existing) =
        db::find_import_by_path_fingerprint(conn, path, size_bytes, modified_at)?
    {
        return Ok(ImportCandidateClassification {
            is_duplicate: true,
            duplicate_of_item_id: Some(existing.item_id),
        });
    }

    Ok(ImportCandidateClassification {
        is_duplicate: false,
        duplicate_of_item_id: None,
    })
}

pub fn prepare_import_candidate(path: &Path) -> std::io::Result<PreparedImportCandidate> {
    let details = crate::files::read_file_details(path)?;
    let content_hash = crate::files::content_hash_for_file(path)?;
    let capture_text = crate::files::text_for_file_capture(path)?;
    let mut metadata = crate::files::import_metadata_from_details("", &details, Some(content_hash));
    metadata.source_kind = "watched_folder".to_string();

    Ok(PreparedImportCandidate {
        path: path.to_path_buf(),
        capture_text,
        metadata,
    })
}

pub fn import_prepared_candidate(
    conn: &Connection,
    candidate: PreparedImportCandidate,
) -> AppResult<ImportCandidateResult> {
    let classification = classify_import_candidate(
        conn,
        candidate.metadata.content_hash.as_deref(),
        candidate.metadata.path.as_deref().unwrap_or_default(),
        candidate.metadata.size_bytes,
        candidate.metadata.modified_at.as_deref(),
    )?;

    if classification.is_duplicate {
        return Ok(ImportCandidateResult {
            item: None,
            duplicate_of_item_id: classification.duplicate_of_item_id,
        });
    }

    let item = db::insert_file_item_with_import_metadata(
        conn,
        candidate.capture_text,
        candidate.path.display().to_string(),
        candidate.metadata,
    )?;

    Ok(ImportCandidateResult {
        item: Some(item),
        duplicate_of_item_id: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{insert_file_item, insert_import_metadata, migrate};
    use crate::models::ImportMetadata;
    use rusqlite::Connection;

    fn setup_test_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        migrate(&conn).unwrap();
        conn
    }

    fn sample_import_metadata(item_id: String, content_hash: Option<String>) -> ImportMetadata {
        ImportMetadata {
            id: "meta-1".to_string(),
            item_id,
            source_kind: "file".to_string(),
            path: Some("C:/tmp/a.txt".to_string()),
            file_name: Some("a.txt".to_string()),
            extension: Some("txt".to_string()),
            size_bytes: Some(5),
            modified_at: Some("2026-05-07T10:00:00Z".to_string()),
            content_hash,
            imported_at: "2026-05-07T10:01:00Z".to_string(),
            duplicate_of_item_id: None,
        }
    }

    #[test]
    fn scan_skips_duplicate_hashes_and_counts_them() {
        let conn = setup_test_db();
        let existing = insert_file_item(
            &conn,
            "Existing file".to_string(),
            "C:/tmp/a.txt".to_string(),
        )
        .unwrap();
        insert_import_metadata(
            &conn,
            &sample_import_metadata(existing.id.clone(), Some("hash-a".to_string())),
        )
        .unwrap();

        let result =
            classify_import_candidate(&conn, Some("hash-a"), "C:/tmp/a-copy.txt", Some(5), None)
                .unwrap();

        assert!(result.is_duplicate);
        assert_eq!(
            result.duplicate_of_item_id.as_deref(),
            Some(existing.id.as_str())
        );
    }

    #[test]
    fn hash_mismatch_does_not_fall_back_to_path_fingerprint() {
        let conn = setup_test_db();
        let existing = insert_file_item(
            &conn,
            "Existing file".to_string(),
            "C:/tmp/a.txt".to_string(),
        )
        .unwrap();
        insert_import_metadata(
            &conn,
            &sample_import_metadata(existing.id.clone(), Some("hash-a".to_string())),
        )
        .unwrap();

        let result =
            classify_import_candidate(
                &conn,
                Some("hash-b"),
                "C:/tmp/a.txt",
                Some(5),
                Some("2026-05-07T10:00:00Z"),
            )
            .unwrap();

        assert!(!result.is_duplicate);
        assert!(result.duplicate_of_item_id.is_none());
    }

    #[test]
    fn missing_hash_falls_back_to_path_fingerprint() {
        let conn = setup_test_db();
        let existing = insert_file_item(
            &conn,
            "Existing file".to_string(),
            "C:/tmp/a.txt".to_string(),
        )
        .unwrap();
        insert_import_metadata(&conn, &sample_import_metadata(existing.id.clone(), None)).unwrap();

        let result = classify_import_candidate(
            &conn,
            None,
            "C:/tmp/a.txt",
            Some(5),
            Some("2026-05-07T10:00:00Z"),
        )
        .unwrap();

        assert!(result.is_duplicate);
        assert_eq!(
            result.duplicate_of_item_id.as_deref(),
            Some(existing.id.as_str())
        );
    }
}
