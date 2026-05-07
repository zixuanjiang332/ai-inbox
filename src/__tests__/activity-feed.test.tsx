import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ActivityFeed from "../components/ActivityFeed";
import { renderWithI18n } from "../test/renderWithI18n";

describe("ActivityFeed", () => {
  it("shows import progress and failed rows link to pending", async () => {
    const onOpenPending = vi.fn();

    renderWithI18n(
      <ActivityFeed
        entries={[
          {
            id: "a1",
            kind: "import",
            status: "running",
            title: "Reading file metadata",
            detail: "report.pdf",
          },
          {
            id: "a2",
            kind: "processing",
            status: "failed",
            title: "Processing failed",
            detail: "Original capture is safe.",
          },
        ]}
        onOpenPending={onOpenPending}
      />,
    );

    expect(screen.getByText("Reading file metadata")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Open Pending" }));

    expect(onOpenPending).toHaveBeenCalledTimes(1);
  });
});
