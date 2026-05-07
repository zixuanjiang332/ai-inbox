import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CommandCenter from "../components/CommandCenter";
import { runAssistantActionV2 } from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  applyAssistantProposal: vi.fn(),
  listAssistantActionHistory: vi.fn().mockResolvedValue([]),
  listSavedAssistantActions: vi.fn().mockResolvedValue([]),
  runAssistantActionV2: vi.fn(),
}));

describe("CommandCenter v2", () => {
  it("runs a transform action for selected items and renders proposals", async () => {
    vi.mocked(runAssistantActionV2).mockResolvedValue({
      title: "Todos",
      body: "Found 2 todos.",
      itemIds: ["item-1"],
      providerUsed: true,
      proposals: [
        {
          id: "proposal-1",
          kind: "create_todo",
          label: "Create todo",
          payloadJson: "{\"text\":\"Follow up\"}",
        },
      ],
    });

    renderWithI18n(
      <CommandCenter
        open
        items={fixtureItems}
        selectedItemIds={["item-1"]}
        onClose={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByText("Transform"));
    await userEvent.selectOptions(screen.getByLabelText("Action"), "extract_todos");
    await userEvent.click(screen.getByRole("button", { name: "Run" }));

    expect(await screen.findByText("Found 2 todos.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create todo" })).toBeInTheDocument();
  });
});
