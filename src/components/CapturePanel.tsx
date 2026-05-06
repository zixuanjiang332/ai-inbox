import { FormEvent, useState } from "react";

interface CapturePanelProps {
  busy: boolean;
  onCaptureText: (text: string) => Promise<boolean> | boolean | void;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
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

  return (
    <form className="capture-panel" onSubmit={handleSubmit}>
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
          onClick={() => onImportFiles?.([])}
        >
          Import files
        </button>
        <button type="submit" disabled={busy || text.trim().length === 0}>
          Save text
        </button>
      </div>
    </form>
  );
}
