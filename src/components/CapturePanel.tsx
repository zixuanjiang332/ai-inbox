import { DragEvent, FormEvent, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { createWorker } from "tesseract.js";
import { createOcrCaptureText } from "../lib/ocr";

interface CapturePanelProps {
  busy: boolean;
  onCaptureText: (text: string) => Promise<boolean> | boolean | void;
  onCaptureOcrText?: (text: string) => Promise<boolean> | boolean | void;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
  onCaptureError?: (message: string) => void;
}

type RuntimeFile = File & {
  path?: unknown;
};

function normalizeSelectedPaths(selected: string | string[] | null): string[] {
  if (Array.isArray(selected)) {
    return selected;
  }
  return selected ? [selected] : [];
}

function isAbsoluteNativePath(path: string): boolean {
  return /^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(path);
}

function extractRuntimeFilePaths(files: FileList | File[] | null | undefined): string[] {
  return Array.from(files ?? []).flatMap((file) => {
    const runtimeFile = file as RuntimeFile;
    if (typeof runtimeFile.path === "string") {
      const path = runtimeFile.path.trim();
      return isAbsoluteNativePath(path) ? [path] : [];
    }
    return [];
  });
}

export default function CapturePanel({
  busy,
  onCaptureText,
  onCaptureOcrText,
  onImportFiles,
  onCaptureError,
}: CapturePanelProps) {
  const [text, setText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);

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
    if (!navigator.clipboard?.readText) {
      onCaptureError?.("Could not read clipboard.");
      return;
    }
    try {
      const value = (await navigator.clipboard.readText()).trim();
      if (!value) {
        return;
      }
      await onCaptureText(value);
    } catch {
      onCaptureError?.("Could not read clipboard.");
    }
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

  async function handleImagePicker() {
    let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
    setOcrBusy(true);

    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }],
      });
      if (!selected || Array.isArray(selected)) {
        return;
      }

      worker = await createWorker("chi_sim+eng");
      const result = await worker.recognize(selected);
      const captureText = createOcrCaptureText(selected, result.data.text);
      await onCaptureOcrText?.(captureText);
    } catch {
      onCaptureError?.("Could not read image text.");
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // Ignore cleanup failures after the primary OCR result has already been handled.
        }
      }
      setOcrBusy(false);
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
        <button type="button" disabled={busy || ocrBusy} onClick={handleImagePicker}>
          Import image OCR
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
