use std::path::Path;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileMetadata {
    pub file_name: String,
    pub extension: Option<String>,
    pub size_bytes: u64,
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
}
