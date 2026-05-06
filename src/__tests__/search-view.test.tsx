import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SearchView from "../components/SearchView";
import { fixtureItems } from "../lib/fixtures";

describe("SearchView", () => {
  it("keeps matching items visible when searching inbox text", async () => {
    render(<SearchView items={fixtureItems} />);

    await userEvent.type(screen.getByLabelText("Search inbox"), "验证码");

    expect(screen.getByText("客户反馈：登录验证码收不到")).toBeInTheDocument();
  });
});
