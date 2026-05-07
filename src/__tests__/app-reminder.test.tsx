import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { fixtureItems } from "../lib/fixtures";
import { listHydratedItems, previewNotification } from "../lib/api";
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

beforeEach(() => {
  vi.clearAllMocks();
});

describe("App reminder previews", () => {
  it("routes notification preview errors to the app error banner", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue(fixtureItems);
    vi.mocked(previewNotification).mockRejectedValue(new Error("notifications unavailable"));

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Tomorrow morning" }));

    expect(previewNotification).toHaveBeenCalledWith(
      "AI Inbox: Tomorrow morning",
      "回复验证码问题处理进展",
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("notifications unavailable");
  });

  it("uses the fallback notification body for whitespace-only reminder text", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([
      {
        ...fixtureItems[0],
        reminders: [{ ...fixtureItems[0].reminders[0], text: "   " }],
      },
    ]);
    vi.mocked(previewNotification).mockResolvedValue(undefined);

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Remind in 30 minutes" }));

    expect(previewNotification).toHaveBeenCalledWith(
      "AI Inbox: Remind in 30 minutes",
      "Open this item in AI Inbox.",
    );
  });
});
