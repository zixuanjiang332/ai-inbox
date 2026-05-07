import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import FirstRunChecklist from "../components/FirstRunChecklist";
import { renderWithI18n } from "../test/renderWithI18n";

describe("FirstRunChecklist", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persists checked items", async () => {
    renderWithI18n(<FirstRunChecklist />);

    await userEvent.click(screen.getByRole("checkbox", { name: "Capture something" }));

    expect(localStorage.getItem("ai-inbox.v0.4.checklist")).toContain("capture");
  });
});
