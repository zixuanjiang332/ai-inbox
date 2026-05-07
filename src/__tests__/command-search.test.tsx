import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CommandCenter from "../components/CommandCenter";
import SearchView from "../components/SearchView";
import { runAssistantAction } from "../lib/api";
import { fixtureItems } from "../lib/fixtures";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  runAssistantAction: vi.fn(),
}));

describe("search filters and command center", () => {
  it("filters search results by importance and todo presence", async () => {
    renderWithI18n(<SearchView items={fixtureItems} />);

    await userEvent.selectOptions(screen.getByLabelText("Importance"), "high");
    await userEvent.selectOptions(screen.getByLabelText("Todos"), "with_todos");

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Importance"), "low");

    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("filters search results by processing status, source, and reminder presence", async () => {
    renderWithI18n(<SearchView items={fixtureItems} />);

    await userEvent.selectOptions(screen.getByLabelText("Status"), "processed");
    await userEvent.selectOptions(screen.getByLabelText("Source"), "clipboard");
    await userEvent.selectOptions(screen.getByLabelText("Reminders"), "with_reminders");

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText("Source"), "file");

    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("runs a local assistant command and displays the result", async () => {
    vi.mocked(runAssistantAction).mockResolvedValue({
      title: "Clean text",
      body: "hello world",
      itemIds: [],
    });

    renderWithI18n(<CommandCenter open onClose={vi.fn()} items={fixtureItems} />);

    await userEvent.type(screen.getByLabelText("Assistant command"), "hello world");
    await userEvent.click(screen.getByRole("button", { name: "Clean text" }));

    expect(runAssistantAction).toHaveBeenCalledWith({
      action: "clean_text",
      text: "hello world",
    });
    expect(await screen.findByRole("status")).toHaveTextContent("hello world");
  });
});
