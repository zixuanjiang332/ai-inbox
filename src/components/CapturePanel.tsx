import { DragEvent, FormEvent, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";

interface CapturePanelProps {
  busy: boolean;
  onCaptureText: (text: string) => Promise<boolean> | boolean | void;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
}

type RuntimeFile = File & {
  path?: unknown;
  webkitRelativePath?: string;
};

function normalizeSelectedPaths(selected: string | string[] | null): string[] {
  if (Array.isArray(selected)) {
    return selected;
  }
  return selected ? [selected] : [];
}

function extractRuntimeFilePaths(files: FileList | File[] | null | undefined): string[] {
  return Array.from(files ?? []).flatMap((file) => {
    const runtimeFile = file as RuntimeFile;
    if (typeof runtimeFile.path === "string" && runtimeFile.path.trim().length > 0) {
      return [runtimeFile.path.trim()];
    }
    if (
      typeof runtimeFile.webkitRelativePath === "string" &&
      runtimeFile.webkitRelativePath.trim().length > 0
    ) {
      return [runtimeFile.webkitRelativePath.trim()];
    }
    return [];
  });
}

export default function CapturePanel({ busy, onCaptureText, onImportFiles }: CapturePanelProps) {
  const [text, setText] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    const result = await onCaptureText(trimmed);
    if (result !== false) {
      setText("");
    }
  }

  async function handleClipboard() {
    const value = (await navigator.clipboard.readText()).trim();
    if (!value) {
      return;
    }
    await onCaptureText(value);
  }

  async function handleFilePicker() {
    if (!onImportFiles) {
      return;
    }
    const selected = await open({
      multiple: true,
      directory: false,
    });
    const paths = normalizeSelectedPaths(selected);
    if (paths.length > 0) {
      await onImportFiles(paths);
    }
  }

  function handleDragOver(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  function handleDrop(event: DragEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !onImportFiles) {
      return;
    }
    const paths = extractRuntimeFilePaths(event.dataTransfer.files);
    if (paths.length > 0) {
      void onImportFiles(paths);
    }
  }

  return (
    <form
      className="capture-panel"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onSubmit={handleSubmit}
    >
      <label htmlFor="capture-text">Capture text</label>
      <textarea
        id="capture-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste chat messages, webpage text, reminders, or notes"
        rows={4}
      />
      <div className="capture-actions">
        <button
          type="button"
          disabled={busy || !onImportFiles}
          onClick={handleFilePicker}
        >
          Import files
        </button>
        <button type="button" disabled={busy} onClick={handleClipboard}>
          Save clipboard
        </button>
        <button type="submit" disabled={busy || text.trim().length === 0}>
          Save text
        </button>
      </div>
    </form>
  );
}
