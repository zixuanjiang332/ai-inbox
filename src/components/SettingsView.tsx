import { FolderPlus, FolderSearch } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ingestFolderOnce, validateWatchFolder } from "../lib/api";
import type { FolderIngestResult } from "../lib/types";

const aiModes = [
  { label: "Basic", value: "basic" },
  { label: "OpenAI-compatible API", value: "open_ai_compatible" },
  { label: "Ollama local endpoint", value: "ollama" },
] as const;

type AiMode = (typeof aiModes)[number]["value"];
type WatchFolderStatus = {
  kind: "error" | "info" | "success";
  message: string;
};

interface SettingsViewProps {
  onScanWatchFolder?: (path: string) => Promise<FolderIngestResult>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function SettingsView({ onScanWatchFolder = ingestFolderOnce }: SettingsViewProps) {
  const [aiMode, setAiMode] = useState<AiMode>("basic");
  const [localOnly, setLocalOnly] = useState(true);
  const [sendForEnrichment, setSendForEnrichment] = useState(false);
  const [watchFolderPath, setWatchFolderPath] = useState("");
  const [watchedFolders, setWatchedFolders] = useState<string[]>([]);
  const [watchFolderStatus, setWatchFolderStatus] = useState<WatchFolderStatus | null>(null);
  const [isValidatingWatchFolder, setIsValidatingWatchFolder] = useState(false);
  const [isScanningWatchFolder, setIsScanningWatchFolder] = useState(false);
  const activeModeLabel = aiModes.find((mode) => mode.value === aiMode)?.label ?? "Basic";
  const watchFolderCountLabel =
    watchedFolders.length === 0 ? "None" : `${watchedFolders.length} added`;
  const canScanWatchFolder = watchFolderPath.trim().length > 0 && !isScanningWatchFolder;

  function handleLocalOnlyChange(enabled: boolean) {
    setLocalOnly(enabled);
    if (enabled) {
      setSendForEnrichment(false);
    }
  }

  async function handleAddWatchFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsValidatingWatchFolder(true);
    setWatchFolderStatus({ kind: "info", message: "Checking folder" });

    try {
      const normalizedPath = await validateWatchFolder(watchFolderPath);
      setWatchedFolders((current) =>
        current.includes(normalizedPath) ? current : [...current, normalizedPath],
      );
      setWatchFolderPath("");
      setWatchFolderStatus({ kind: "success", message: "Folder added" });
    } catch (error) {
      setWatchFolderStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsValidatingWatchFolder(false);
    }
  }

  async function handleScanWatchFolder() {
    setIsScanningWatchFolder(true);
    setWatchFolderStatus({ kind: "info", message: "Scanning folder" });

    try {
      const result = await onScanWatchFolder(watchFolderPath);
      const itemLabel = result.items.length === 1 ? "item" : "items";
      const failureMessage =
        result.failedCount > 0 ? `, ${result.failedCount} failed` : "";
      setWatchFolderStatus({
        kind: "success",
        message: `Imported ${result.items.length} ${itemLabel}${failureMessage}`,
      });
    } catch (error) {
      setWatchFolderStatus({ kind: "error", message: errorMessage(error) });
    } finally {
      setIsScanningWatchFolder(false);
    }
  }

  return (
    <div className="settings-grid">
      <section className="settings-section" aria-labelledby="ai-mode-heading">
        <div className="settings-section-header">
          <h2 id="ai-mode-heading">AI mode</h2>
          <span>{activeModeLabel}</span>
        </div>
        <div className="segmented-control" aria-label="AI mode">
          {aiModes.map((mode) => (
            <label
              className={aiMode === mode.value ? "active" : ""}
              key={mode.value}
            >
              <input
                type="radio"
                name="ai-mode"
                value={mode.value}
                checked={aiMode === mode.value}
                onChange={() => setAiMode(mode.value)}
              />
              {mode.label}
            </label>
          ))}
        </div>
      </section>

      <section className="settings-section" aria-labelledby="provider-heading">
        <div className="settings-section-header">
          <h2 id="provider-heading">Provider</h2>
          <span>{localOnly ? "Local only" : "Configured"}</span>
        </div>
        <label>
          Base URL
          <input
            type="url"
            placeholder="https://api.example.com/v1 or http://localhost:11434/v1"
            disabled={localOnly}
          />
        </label>
        <label>
          Model
          <input
            type="text"
            placeholder="gpt-4o-mini, deepseek-chat, qwen-plus, llama3.1"
            disabled={localOnly}
          />
        </label>
        <label>
          API key
          <input type="password" placeholder="Stored by the desktop app" disabled={localOnly} />
        </label>
      </section>

      <section className="settings-section" aria-labelledby="privacy-heading">
        <div className="settings-section-header">
          <h2 id="privacy-heading">Privacy</h2>
          <span>Capture handling</span>
        </div>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={localOnly}
            onChange={(event) => handleLocalOnlyChange(event.target.checked)}
          />
          <span>Local-only mode</span>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={!localOnly && sendForEnrichment}
            disabled={localOnly}
            onChange={(event) => setSendForEnrichment(event.target.checked)}
          />
          <span>Send captured text to provider</span>
        </label>
        <label className="toggle-row">
          <input type="checkbox" defaultChecked />
          <span>Keep original captures on this device</span>
        </label>
      </section>

      <section className="settings-section" aria-labelledby="watched-folders-heading">
        <div className="settings-section-header">
          <h2 id="watched-folders-heading">Watched folders</h2>
          <span>{watchFolderCountLabel}</span>
        </div>
        <form
          onSubmit={handleAddWatchFolder}
          style={{ alignItems: "end", display: "flex", flexWrap: "wrap", gap: 8 }}
        >
          <label style={{ flex: "1 1 220px" }}>
            Folder path
            <input
              type="text"
              placeholder="C:\\Users\\PC\\Inbox"
              value={watchFolderPath}
              onChange={(event) => setWatchFolderPath(event.target.value)}
            />
          </label>
          <button
            type="submit"
            disabled={isValidatingWatchFolder}
            style={{
              alignItems: "center",
              background: "#1f2937",
              border: "1px solid #1f2937",
              borderRadius: 8,
              color: "#ffffff",
              cursor: isValidatingWatchFolder ? "not-allowed" : "pointer",
              display: "inline-flex",
              flex: "0 0 auto",
              gap: 8,
              justifyContent: "center",
              minHeight: 42,
              opacity: isValidatingWatchFolder ? 0.65 : 1,
              padding: "9px 12px",
            }}
          >
            <FolderPlus aria-hidden="true" focusable="false" size={16} />
            {isValidatingWatchFolder ? "Checking" : "Add folder"}
          </button>
          <button
            type="button"
            disabled={!canScanWatchFolder}
            onClick={handleScanWatchFolder}
            style={{
              alignItems: "center",
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              color: "#1f2937",
              cursor: canScanWatchFolder ? "pointer" : "not-allowed",
              display: "inline-flex",
              flex: "0 0 auto",
              gap: 8,
              justifyContent: "center",
              minHeight: 42,
              opacity: canScanWatchFolder ? 1 : 0.65,
              padding: "9px 12px",
            }}
          >
            <FolderSearch aria-hidden="true" focusable="false" size={16} />
            {isScanningWatchFolder ? "Scanning" : "Scan folder now"}
          </button>
        </form>
        {watchFolderStatus ? (
          <p
            role={watchFolderStatus.kind === "error" ? "alert" : "status"}
            style={{
              color: watchFolderStatus.kind === "error" ? "#991b1b" : "#166534",
              margin: 0,
            }}
          >
            {watchFolderStatus.message}
          </p>
        ) : null}
        {watchedFolders.length > 0 ? (
          <ul aria-label="Watched folders" style={{ margin: 0, paddingLeft: 20 }}>
            {watchedFolders.map((folder) => (
              <li key={folder}>{folder}</li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
