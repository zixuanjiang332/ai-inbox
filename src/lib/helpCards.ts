export const HELP_CARD_STORAGE_KEY = "ai-inbox.dismissed-help-cards";

export const helpCardIds = [
  "inbox-capture",
  "today-focus",
  "pending-processing",
  "search-scope",
  "settings-privacy",
] as const;

export type HelpCardId = (typeof helpCardIds)[number];

function isHelpCardId(value: unknown): value is HelpCardId {
  return typeof value === "string" && (helpCardIds as readonly string[]).includes(value);
}

function readDismissedIds(): HelpCardId[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(HELP_CARD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isHelpCardId) : [];
  } catch {
    return [];
  }
}

export function isHelpCardDismissed(id: HelpCardId) {
  return readDismissedIds().includes(id);
}

export function dismissHelpCard(id: HelpCardId) {
  if (typeof window === "undefined") {
    return;
  }

  const ids = readDismissedIds();
  const nextIds = ids.includes(id) ? ids : [...ids, id];

  try {
    window.localStorage.setItem(HELP_CARD_STORAGE_KEY, JSON.stringify(nextIds));
  } catch {
    // Keep HelpCard usable when localStorage is blocked or full.
  }
}
