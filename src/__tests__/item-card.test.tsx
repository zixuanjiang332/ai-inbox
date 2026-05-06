import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ItemCard from "../components/ItemCard";
import { fixtureItems } from "../lib/fixtures";

describe("ItemCard", () => {
  it("shows title, summary, status, and tags", () => {
    render(<ItemCard item={fixtureItems[0]} />);

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();
    expect(screen.getByText(/需要检查短信通道/)).toBeInTheDocument();
    expect(screen.getByText("processed")).toBeInTheDocument();
    expect(screen.getByText("工作")).toBeInTheDocument();
  });
});
