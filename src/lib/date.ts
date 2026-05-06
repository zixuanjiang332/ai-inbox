export function isTodayIso(iso: string, now = new Date()): boolean {
  const value = new Date(iso);
  return (
    value.getFullYear() === now.getFullYear() &&
    value.getMonth() === now.getMonth() &&
    value.getDate() === now.getDate()
  );
}

export function formatDueLabel(iso: string | null): string {
  if (!iso) {
    return "No reminder";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
