import type { CreateTextItemRequest, InboxItem, ReminderPreset } from "../lib/types";
import CapturePanel from "./CapturePanel";
import ItemCard from "./ItemCard";

type CaptureTextSource = Omit<CreateTextItemRequest, "text">;

interface InboxViewProps {
  items: InboxItem[];
  busy: boolean;
  onCaptureText: (text: string, source?: CaptureTextSource) => Promise<boolean>;
  onCaptureOcrText?: (
    text: string,
    source?: CaptureTextSource,
  ) => Promise<boolean> | boolean | void;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
  onCaptureError?: (message: string) => void;
  onPreviewReminder?: (item: InboxItem, preset: ReminderPreset) => Promise<void> | void;
}

export default function InboxView({
  items,
  busy,
  onCaptureText,
  onCaptureOcrText,
  onImportFiles,
  onCaptureError,
  onPreviewReminder,
}: InboxViewProps) {
  return (
    <div className="view-stack">
      <CapturePanel
        busy={busy}
        onCaptureText={onCaptureText}
        onCaptureOcrText={onCaptureOcrText}
        onImportFiles={onImportFiles}
        onCaptureError={onCaptureError}
      />
      <div className="card-list">
        {items.map((item) => (
          <ItemCard item={item} key={item.id} onPreviewReminder={onPreviewReminder} />
        ))}
      </div>
    </div>
  );
}
