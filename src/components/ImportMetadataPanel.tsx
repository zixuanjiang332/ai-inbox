import { useEffect, useState } from "react";
import { listImportMetadata } from "../lib/api";
import type { ImportMetadata, InboxItem } from "../lib/types";
import { useI18n } from "../i18n/useI18n";

interface ImportMetadataPanelProps {
  item: InboxItem;
}

function formatBytes(value: number | null) {
  if (value === null) {
    return "";
  }
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value: string | null) {
  if (!value) {
    return "";
  }
  return value.replace("T", " ").slice(0, 16);
}

export default function ImportMetadataPanel({ item }: ImportMetadataPanelProps) {
  const { t } = useI18n();
  const [metadata, setMetadata] = useState<ImportMetadata[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setMetadata([]);
    setError(null);

    void listImportMetadata(item.id)
      .then((rows) => {
        if (active) {
          setMetadata(rows);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : String(loadError));
        }
      });

    return () => {
      active = false;
    };
  }, [item.id]);

  if (error) {
    return <p className="import-metadata-error">{error}</p>;
  }

  if (metadata.length === 0) {
    return <p>{t("detail.importMetadata.empty")}</p>;
  }

  return (
    <div className="import-metadata-list">
      {metadata.map((row) => (
        <dl className="import-metadata-row" key={row.id}>
          {row.fileName ? (
            <>
              <dt>{t("detail.importMetadata.fileName")}</dt>
              <dd>{row.fileName}</dd>
            </>
          ) : null}
          {row.extension ? (
            <>
              <dt>{t("detail.importMetadata.extension")}</dt>
              <dd>{row.extension}</dd>
            </>
          ) : null}
          {row.sizeBytes !== null ? (
            <>
              <dt>{t("detail.importMetadata.size")}</dt>
              <dd>{formatBytes(row.sizeBytes)}</dd>
            </>
          ) : null}
          {row.modifiedAt ? (
            <>
              <dt>{t("detail.importMetadata.modifiedAt")}</dt>
              <dd>{formatDate(row.modifiedAt)}</dd>
            </>
          ) : null}
          {row.contentHash ? (
            <>
              <dt>{t("detail.importMetadata.hash")}</dt>
              <dd className="import-metadata-hash">{row.contentHash}</dd>
            </>
          ) : null}
          <dt>{t("detail.importMetadata.importedAt")}</dt>
          <dd>{formatDate(row.importedAt)}</dd>
          {row.duplicateOfItemId ? (
            <>
              <dt>{t("detail.importMetadata.duplicate")}</dt>
              <dd>{row.duplicateOfItemId}</dd>
            </>
          ) : null}
        </dl>
      ))}
    </div>
  );
}
