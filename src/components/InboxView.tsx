import type { InboxItem } from "../lib/types";
import CapturePanel from "./CapturePanel";
import ItemCard from "./ItemCard";

interface InboxViewProps {
  items: InboxItem[];
  busy: boolean;
  onCaptureText: (text: string) => Promise<boolean>;
  onImportFiles?: (paths: string[]) => Promise<void> | void;
  onCaptureError?: (message: string) => void;
}

export default function InboxView({
  items,
  busy,
  onCaptureText,
  onImportFiles,
  onCaptureError,
}: InboxViewProps) {
  return (
    <div className="view-stack">
      <CapturePanel
        busy={busy}
        onCaptureText={onCaptureText}
        onImportFiles={onImportFiles}
        onCaptureError={onCaptureError}
      />
      <div className="card-list">
        {items.map((item) => (
          <ItemCard item={item} key={item.id} />
        ))}
      </div>
    </div>
  );
}
