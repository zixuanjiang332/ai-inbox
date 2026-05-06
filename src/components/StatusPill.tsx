import type { ProcessingStatus } from "../lib/types";

interface StatusPillProps {
  status: ProcessingStatus;
}

export default function StatusPill({ status }: StatusPillProps) {
  return <span className={`status-pill status-${status}`}>{status}</span>;
}
