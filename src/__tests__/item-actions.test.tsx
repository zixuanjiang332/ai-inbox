import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ItemCard from "../components/ItemCard";
import ItemDetailPanel from "../components/ItemDetailPanel";
import { fixtureItems } from "../lib/fixtures";
import { renderWithI18n } from "../test/renderWithI18n";

describe("item actions", () => {
  it("lets users complete todos from an item card", async () => {
    const onToggleTodo = vi.fn();
    renderWithI18n(<ItemCard item={fixtureItems[0]} onToggleTodo={onToggleTodo} />);

    await userEvent.click(screen.getByRole("checkbox", { name: /回复验证码问题处理进展/ }));

    expect(onToggleTodo).toHaveBeenCalledWith("todo-1", true);
  });

  it("opens item details from an item card", async () => {
    const onOpenItem = vi.fn();
    renderWithI18n(<ItemCard item={fixtureItems[0]} onOpenItem={onOpenItem} />);

    await userEvent.click(screen.getByRole("button", { name: "View details" }));

    expect(onOpenItem).toHaveBeenCalledWith("fixture-1");
  });

  it("saves edited title and summary from the detail panel", async () => {
    const onSave = vi.fn();
    renderWithI18n(
      <ItemDetailPanel
        item={fixtureItems[0]}
        onClose={vi.fn()}
        onSave={onSave}
        onToggleTodo={vi.fn()}
        onArchive={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    await userEvent.clear(screen.getByLabelText("Title"));
    await userEvent.type(screen.getByLabelText("Title"), "Updated title");
    await userEvent.clear(screen.getByLabelText("Summary"));
    await userEvent.type(screen.getByLabelText("Summary"), "Updated summary");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onSave).toHaveBeenCalledWith({
      itemId: "fixture-1",
      title: "Updated title",
      summary: "Updated summary",
    });
  });
});
