import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { open } from "@tauri-apps/plugin-dialog";
import App from "../App";
import type { InboxItem } from "../lib/types";
import { createFileItem, listHydratedItems } from "../lib/api";

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  listHydratedItems: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
}));

const importedItem: InboxItem = {
  id: "imported-1",
  sourceType: "file",
  sourceLabel: "ok.txt",
  title: "Imported ok.txt",
  summary: "Imported file",
  extractedText: "ok",
  originalText: "",
  filePath: "C:/tmp/ok.txt",
  createdAt: "2026-05-06T12:00:00Z",
  updatedAt: "2026-05-06T12:00:00Z",
  status: "pending",
  importance: "normal",
  errorMessage: null,
  tags: [],
  todos: [],
  reminders: [],
};

describe("App file import", () => {
  it("keeps successful imports when another selected file fails", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);
    vi.mocked(open).mockResolvedValue(["C:/tmp/ok.txt", "C:/tmp/fail.txt"]);
    vi.mocked(createFileItem)
      .mockResolvedValueOnce(importedItem)
      .mockRejectedValueOnce(new Error("disk read failed"));

    render(<App />);

    await waitFor(() => expect(listHydratedItems).toHaveBeenCalled());
    await userEvent.click(screen.getByRole("button", { name: "Import files" }));

    expect(await screen.findByText("Imported ok.txt")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("1 file failed to import.");
  });
});
