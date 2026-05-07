import { useEffect } from "react";
import { listDueReminders, markReminderSent, previewNotification } from "../lib/api";

interface ReminderLoopOptions {
  enabled: boolean;
  setError: (message: string | null) => void;
  intervalMs?: number;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isBrowserPreviewInvokeError(error: unknown): boolean {
  return errorMessage(error).includes("reading 'invoke'");
}

export function useReminderLoop({
  enabled,
  setError,
  intervalMs = 60_000,
}: ReminderLoopOptions) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;

    async function checkDueReminders() {
      try {
        const dueReminders = (await listDueReminders(new Date().toISOString())) ?? [];
        for (const due of dueReminders) {
          if (cancelled) {
            return;
          }
          const body =
            due.item.title || due.item.summary || due.item.extractedText || due.reminder.text;
          await previewNotification(`AI Inbox: ${due.reminder.text}`, body);
          await markReminderSent(due.reminder.id);
        }
      } catch (error) {
        if (!cancelled && !isBrowserPreviewInvokeError(error)) {
          setError(errorMessage(error));
        }
      }
    }

    void checkDueReminders();
    const interval = window.setInterval(() => {
      void checkDueReminders();
    }, intervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [enabled, intervalMs, setError]);
}
