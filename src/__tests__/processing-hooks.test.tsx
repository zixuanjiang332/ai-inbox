import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useProcessingQueue } from "../app/useProcessingQueue";
import { useReminderLoop } from "../app/useReminderLoop";
import {
  listDueReminders,
  markReminderSent,
  previewNotification,
  processHydratedItem,
  retryFailedItems,
} from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import type { InboxItem } from "../lib/types";

vi.mock("../lib/api", () => ({
  listDueReminders: vi.fn(),
  markReminderSent: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
  retryFailedItems: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useProcessingQueue", () => {
  it("processes newly queued pending items and merges returned cards", async () => {
    const pending = { ...fixtureItems[0], id: "pending-1", status: "pending" as const };
    const processed = {
      ...pending,
      status: "processed" as const,
      title: "Processed title",
      tags: [{ id: "tag-work", name: "work", color: "#2563eb" }],
    };
    const updates: InboxItem[][] = [];
    vi.mocked(processHydratedItem).mockResolvedValue(processed);

    const { result } = renderHook(() =>
      useProcessingQueue({
        setItems: (updater) => {
          const current = updates[updates.length - 1] ?? [pending];
          const next = typeof updater === "function" ? updater(current) : updater;
          updates.push(next);
        },
        setError: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.processItems([pending]);
    });

    expect(processHydratedItem).toHaveBeenCalledWith("pending-1");
    expect(updates[updates.length - 1]?.[0]).toMatchObject({
      id: "pending-1",
      title: "Processed title",
      tags: [{ name: "work" }],
    });
  });

  it("retries failed items through the backend batch command", async () => {
    const retried = { ...fixtureItems[0], id: "failed-1", status: "processed" as const };
    const setItems = vi.fn();
    vi.mocked(retryFailedItems).mockResolvedValue({
      processedCount: 1,
      failedCount: 0,
      items: [retried],
    });

    const { result } = renderHook(() =>
      useProcessingQueue({
        setItems,
        setError: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.retryFailed();
    });

    expect(retryFailedItems).toHaveBeenCalled();
    expect(setItems).toHaveBeenCalled();
  });

  it("keeps automatic processing local when provider settings are unavailable", async () => {
    const pending = { ...fixtureItems[0], id: "pending-local", status: "pending" as const };
    vi.mocked(processHydratedItem).mockResolvedValue({
      ...pending,
      status: "processed",
      title: "Processed local item",
    });
    const setItems = vi.fn();

    const { result } = renderHook(() => useProcessingQueue({ setItems, setError: vi.fn() }));
    await act(async () => result.current.processItems([pending]));

    expect(processHydratedItem).toHaveBeenCalledWith("pending-local");
    expect(setItems).toHaveBeenCalledWith(expect.any(Function));

    const updater = setItems.mock.calls[0]?.[0];
    expect(typeof updater).toBe("function");
    const updatedItems = updater([pending]);
    expect(updatedItems).toHaveLength(1);
    expect(updatedItems[0]).toMatchObject({
      id: "pending-local",
      status: "processed",
      title: "Processed local item",
    });
  });
});

describe("useReminderLoop", () => {
  it("shows due reminder notifications and marks them sent", async () => {
    const dueItem = fixtureItems[0];
    vi.mocked(listDueReminders).mockResolvedValue([
      {
        reminder: {
          id: "reminder-1",
          itemId: dueItem.id,
          text: "Submit report",
          remindAt: "2026-05-07T09:00:00Z",
          status: "scheduled",
        },
        item: dueItem,
      },
    ]);
    vi.mocked(previewNotification).mockResolvedValue(undefined);
    vi.mocked(markReminderSent).mockResolvedValue({
      id: "reminder-1",
      itemId: dueItem.id,
      text: "Submit report",
      remindAt: "2026-05-07T09:00:00Z",
      status: "sent",
    });

    renderHook(() => useReminderLoop({ enabled: true, setError: vi.fn(), intervalMs: 1000 }));

    await waitFor(() => expect(listDueReminders).toHaveBeenCalled());
    await waitFor(() =>
      expect(previewNotification).toHaveBeenCalledWith("AI Inbox: Submit report", dueItem.title),
    );
    expect(markReminderSent).toHaveBeenCalledWith("reminder-1");
  });

  it("does not surface Tauri invoke availability errors during browser preview", async () => {
    const setError = vi.fn();
    vi.mocked(listDueReminders).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    renderHook(() => useReminderLoop({ enabled: true, setError, intervalMs: 1000 }));

    await waitFor(() => expect(listDueReminders).toHaveBeenCalled());
    expect(setError).not.toHaveBeenCalled();
  });
});
