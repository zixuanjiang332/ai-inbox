import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ItemCard, { invokePreviewReminder } from "../components/ItemCard";
import { fixtureItems } from "../lib/fixtures";
import { renderWithI18n } from "../test/renderWithI18n";

describe("ItemCard", () => {
  it("shows title, summary, status, and tags", () => {
    renderWithI18n(<ItemCard item={fixtureItems[0]} />);

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();
    expect(screen.getByText(/需要检查短信通道/)).toBeInTheDocument();
    expect(screen.getByText("Processed")).toBeInTheDocument();
    expect(screen.getByText("工作")).toBeInTheDocument();
  });

  it("disables reminder presets until a preview handler is provided", () => {
    renderWithI18n(<ItemCard item={fixtureItems[0]} />);

    expect(screen.getByRole("button", { name: "Remind in 30 minutes" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tonight" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tomorrow morning" })).toBeDisabled();
  });

  it("passes reminder preset selections to the preview handler", async () => {
    const onPreviewReminder = vi.fn();
    renderWithI18n(<ItemCard item={fixtureItems[0]} onPreviewReminder={onPreviewReminder} />);

    await userEvent.click(screen.getByRole("button", { name: "Tonight" }));

    expect(onPreviewReminder).toHaveBeenCalledWith(fixtureItems[0], "tonight");
  });

  it("localizes fallback title and reminder presets in Chinese", () => {
    renderWithI18n(<ItemCard item={{ ...fixtureItems[0], title: "" }} />, {
      languagePreference: "zh-CN",
    });

    expect(screen.getByRole("heading", { name: "未命名收集" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "30 分钟后提醒" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "今晚提醒" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "明早提醒" })).toBeDisabled();
  });

  it("localizes known source labels and empty due labels in Chinese", () => {
    renderWithI18n(
      <ItemCard
        item={{
          ...fixtureItems[0],
          sourceType: "clipboard",
          sourceLabel: "Clipboard",
          todos: [{ ...fixtureItems[0].todos[0], dueAt: null }],
        }}
      />,
      { languagePreference: "zh-CN" },
    );

    expect(screen.getByText("剪贴板")).toBeInTheDocument();
    expect(screen.getByText("无提醒")).toBeInTheDocument();
    expect(screen.getByLabelText("提醒预览")).toBeInTheDocument();
    expect(screen.queryByText("Clipboard")).not.toBeInTheDocument();
    expect(screen.queryByText("No reminder")).not.toBeInTheDocument();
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
