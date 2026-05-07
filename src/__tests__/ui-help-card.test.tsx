import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HelpCard } from "../components/ui";
import { HELP_CARD_STORAGE_KEY } from "../lib/helpCards";
import { renderWithI18n } from "../test/renderWithI18n";

describe("HelpCard", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders title, body, and action chips", () => {
    renderWithI18n(
      <HelpCard
        id="inbox-capture"
        title="Start by capturing anything useful"
        body="Paste text, save clipboard content, import files, or run OCR on an image."
        actions={["Paste text", "Import files"]}
      />,
    );

    expect(screen.getByText("Start by capturing anything useful")).toBeInTheDocument();
    expect(
      screen.getByText("Paste text, save clipboard content, import files, or run OCR on an image."),
    ).toBeInTheDocument();
    expect(screen.getByText("Paste text")).toBeInTheDocument();
    expect(screen.getByText("Import files")).toBeInTheDocument();
  });

  it("persists dismissal by stable card id", async () => {
    const { rerender } = renderWithI18n(
      <HelpCard id="inbox-capture" title="Start" body="Body" actions={["Action"]} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(window.localStorage.getItem(HELP_CARD_STORAGE_KEY)).toBe(
      JSON.stringify(["inbox-capture"]),
    );

    rerender(<HelpCard id="inbox-capture" title="Start" body="Body" actions={["Action"]} />);

    expect(screen.queryByText("Start")).not.toBeInTheDocument();
  });

  it("hides in memory when dismissal storage fails", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    try {
      renderWithI18n(
        <HelpCard
          id="inbox-capture"
          title="Storage resilient"
          body="Body"
          actions={["Action"]}
        />,
      );

      await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

      expect(screen.queryByText("Storage resilient")).not.toBeInTheDocument();
    } finally {
      setItem.mockRestore();
    }
  });
});
