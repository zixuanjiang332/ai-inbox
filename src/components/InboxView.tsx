import type { InboxItem } from "../lib/types";
import CapturePanel from "./CapturePanel";
import ItemCard from "./ItemCard";

interface InboxViewProps {
  items: InboxItem[];
  busy: boolean;
  onCaptureText: (text: string) => Promise<boolean>;
}

export default function InboxView({ items, busy, onCaptureText }: InboxViewProps) {
  return (
    <div className="view-stack">
      <CapturePanel busy={busy} onCaptureText={onCaptureText} />
      <div className="card-list">
        {items.map((item) => (
          <ItemCard item={item} key={item.id} />
        ))}
      </div>
    </div>
  );
}
