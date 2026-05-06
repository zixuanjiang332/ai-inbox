export function isTodayIso(iso: string, today: string | Date = new Date()): boolean {
  return calendarDatePart(iso) === calendarDatePart(today);
}

function calendarDatePart(value: string | Date): string {
  if (typeof value === "string") {
    const match = value.match(/^\d{4}-\d{2}-\d{2}/);
    if (match) return match[0];
    return new Date(value).toISOString().slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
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
