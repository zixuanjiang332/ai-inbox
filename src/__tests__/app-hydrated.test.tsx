import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { useInboxData } from "../app/useInboxData";
import { listHydratedItems, processHydratedItem } from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import type { InboxItem } from "../lib/types";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  archiveItem: vi.fn(),
  deleteItem: vi.fn(),
  getSettings: vi.fn(),
  ingestFolderOnce: vi.fn(),
  listHydratedItems: vi.fn(),
  listDueReminders: vi.fn(),
  markReminderSent: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
  retryFailedItems: vi.fn(),
  runAssistantAction: vi.fn(),
  saveSettings: vi.fn(),
  updateItem: vi.fn(),
  updateTodo: vi.fn(),
  validateWatchFolder: vi.fn(),
}));

const failedItem: InboxItem = {
  id: "failed-1",
  sourceType: "manual_text",
  sourceLabel: "Manual",
  title: "发票提醒",
  summary: "Processing failed",
  extractedText: "明天提醒我提交发票",
  originalText: "明天提醒我提交发票",
  filePath: null,
  createdAt: "2026-05-06T12:00:00Z",
  updatedAt: "2026-05-06T12:00:00Z",
  status: "failed",
  importance: "normal",
  errorMessage: "Could not process item",
  archivedAt: null,
  deletedAt: null,
  processedAt: null,
  processingAttempts: 1,
  lastProcessedAt: "2026-05-06T12:00:00Z",
  tags: [],
  todos: [],
  reminders: [],
};

const processedHydratedItem: InboxItem = {
  ...failedItem,
  status: "processed",
  summary: "明天提交发票",
  errorMessage: null,
  tags: [{ id: "tag-财务", name: "财务", color: "#2563eb" }],
  todos: [
    {
      id: "todo-1",
      itemId: "failed-1",
      text: "提交发票",
      completed: false,
      dueAt: null,
      createdAt: "2026-05-06T12:01:00Z",
    },
  ],
  reminders: [],
};

function InboxDataHarness() {
  const { items, error, loadItems } = useInboxData();

  return (
    <section>
      <button type="button" onClick={() => void loadItems()}>
        Reload
      </button>
      {error && <div role="alert">{error}</div>}
      {items.map((item) => (
        <article key={item.id}>{item.title}</article>
      ))}
    </section>
  );
}

describe("App hydrated data flow", () => {
  it("surfaces real backend load errors without showing fixture cards", async () => {
    vi.mocked(listHydratedItems).mockRejectedValue(new Error("database is locked"));

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());

    expect(await screen.findByRole("alert")).toHaveTextContent("database is locked");
    expect(screen.queryByText(fixtureItems[0].title)).not.toBeInTheDocument();
  });

  it("uses fixture cards without an error for browser preview invoke availability failures", async () => {
    vi.mocked(listHydratedItems).mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'invoke')"),
    );

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());

    expect(await screen.findByText(fixtureItems[0].title)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears previously visible items when a later real backend load fails", async () => {
    vi.mocked(listHydratedItems)
      .mockResolvedValueOnce([failedItem])
      .mockRejectedValueOnce(new Error("database is locked"));

    render(<InboxDataHarness />);

    expect(await screen.findByText("发票提醒")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Reload" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("database is locked");
    expect(screen.queryByText("发票提醒")).not.toBeInTheDocument();
  });

  it("loads hydrated items and keeps processed relationships after retry", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([failedItem]);
    vi.mocked(processHydratedItem).mockResolvedValue(processedHydratedItem);

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await waitFor(() =>
      expect(processHydratedItem).toHaveBeenCalledWith("failed-1"),
    );

    await userEvent.click(screen.getByRole("button", { name: "Today" }));

    expect(await screen.findByText("提交发票")).toBeInTheDocument();
  });
});
