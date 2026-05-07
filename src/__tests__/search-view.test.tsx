import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SearchView from "../components/SearchView";
import { fixtureItems } from "../lib/fixtures";
import type { InboxItem } from "../lib/types";
import { renderWithI18n } from "../test/renderWithI18n";

const nonMatchingItem: InboxItem = {
  ...fixtureItems[0],
  id: "fixture-non-match",
  title: "报销发票整理",
  summary: "明天上午提交交通报销材料。",
  extractedText: "请整理地铁票和发票，明天提交财务。",
  originalText: "请整理地铁票和发票，明天提交财务。",
  sourceLabel: "Manual",
  tags: [{ id: "tag-finance", name: "财务", color: "#0f766e" }],
  todos: [],
  reminders: [],
};

describe("SearchView", () => {
  it("keeps matching items visible and filters non-matching items", async () => {
    renderWithI18n(<SearchView items={[...fixtureItems, nonMatchingItem]} />);

    await userEvent.type(screen.getByLabelText("Search inbox"), "验证码");

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();
    expect(screen.queryByText("报销发票整理")).not.toBeInTheDocument();
  });

  it("shows an empty result state for a query with no matches", async () => {
    renderWithI18n(<SearchView items={[...fixtureItems, nonMatchingItem]} />);

    await userEvent.type(screen.getByLabelText("Search inbox"), "不存在的关键词");

    expect(screen.getByText("No matches")).toBeInTheDocument();
    expect(screen.queryByText("客户反馈：登录验证码收不到")).not.toBeInTheDocument();
    expect(screen.queryByText("报销发票整理")).not.toBeInTheDocument();
  });

  it("renders Chinese search help and empty state", () => {
    renderWithI18n(<SearchView items={[]} />, { languagePreference: "zh-CN" });

    expect(screen.getByLabelText("搜索收集箱")).toBeInTheDocument();
    expect(screen.getByText("搜索所有收集字段")).toBeInTheDocument();
    expect(screen.getByText("没有结果")).toBeInTheDocument();
  });
});
