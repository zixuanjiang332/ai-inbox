import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ItemCard, { invokePreviewReminder } from "../components/ItemCard";
import { fixtureItems } from "../lib/fixtures";

describe("ItemCard", () => {
  it("shows title, summary, status, and tags", () => {
    render(<ItemCard item={fixtureItems[0]} />);

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();
    expect(screen.getByText(/需要检查短信通道/)).toBeInTheDocument();
    expect(screen.getByText("processed")).toBeInTheDocument();
    expect(screen.getByText("工作")).toBeInTheDocument();
  });

  it("disables reminder presets until a preview handler is provided", () => {
    render(<ItemCard item={fixtureItems[0]} />);

    expect(screen.getByRole("button", { name: "Remind in 30 minutes" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tonight" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tomorrow morning" })).toBeDisabled();
  });

  it("passes reminder preset selections to the preview handler", async () => {
    const onPreviewReminder = vi.fn();
    render(<ItemCard item={fixtureItems[0]} onPreviewReminder={onPreviewReminder} />);

    await userEvent.click(screen.getByRole("button", { name: "Tonight" }));

    expect(onPreviewReminder).toHaveBeenCalledWith(fixtureItems[0], "tonight");
  });

  it("catches rejected reminder preview handlers at the card boundary", () => {
    const rejectedResult = {
      catch: vi.fn(),
    };
    const onPreviewReminder = vi.fn(() => rejectedResult as unknown as Promise<void>);

    expect(invokePreviewReminder(onPreviewReminder, fixtureItems[0], "tonight")).toBeUndefined();

    expect(onPreviewReminder).toHaveBeenCalledWith(fixtureItems[0], "tonight");
    expect(rejectedResult.catch).toHaveBeenCalledWith(expect.any(Function));
  });
});
