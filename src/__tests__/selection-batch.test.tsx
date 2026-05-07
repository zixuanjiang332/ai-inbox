import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { listHydratedItems } from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  archiveItem: vi.fn(),
  deleteItem: vi.fn(),
  getSettings: vi.fn(),
  ingestFolderOnce: vi.fn(),
  listAssistantActionHistory: vi.fn().mockResolvedValue([]),
  listDueReminders: vi.fn().mockResolvedValue([]),
  listHydratedItems: vi.fn(),
  listSavedAssistantActions: vi.fn().mockResolvedValue([]),
  markReminderSent: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
  retryFailedItems: vi.fn(),
  runAssistantAction: vi.fn(),
  runAssistantActionV2: vi.fn(),
  applyAssistantProposal: vi.fn(),
  saveSettings: vi.fn(),
  updateItem: vi.fn(),
  updateTodo: vi.fn(),
  validateWatchFolder: vi.fn(),
}));

describe("selection batch actions", () => {
  it("opens Command Center scoped to selected items", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue(fixtureItems);

    renderWithI18n(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(
      screen.getByLabelText("Select 客户反馈：登录验证码收不到"),
    );

    expect(screen.getByText("1 selected")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Run command" }));

    expect(
      screen.getByRole("dialog", { name: "Command Center" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Scope")).toHaveValue("selected_items");
  });
});
