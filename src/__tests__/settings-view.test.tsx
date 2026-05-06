import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsView from "../components/SettingsView";
import { validateWatchFolder } from "../lib/api";

vi.mock("../lib/api", () => ({
  validateWatchFolder: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SettingsView", () => {
  it("uses native radio inputs for AI mode choices", () => {
    render(<SettingsView />);

    expect(screen.getByRole("radio", { name: "OpenAI-compatible API" })).toHaveAttribute(
      "type",
      "radio",
    );
    expect(screen.getByRole("radio", { name: "Ollama local endpoint" })).toHaveAttribute(
      "type",
      "radio",
    );
  });

  it("clears provider sending when local-only mode is turned back on", async () => {
    render(<SettingsView />);

    const localOnly = screen.getByLabelText("Local-only mode");
    const sendToProvider = screen.getByLabelText("Send captured text to provider");

    expect(sendToProvider).toBeDisabled();

    await userEvent.click(localOnly);
    await userEvent.click(sendToProvider);

    expect(sendToProvider).toBeChecked();

    await userEvent.click(localOnly);

    expect(sendToProvider).toBeDisabled();
    expect(sendToProvider).not.toBeChecked();
  });

  it("validates and adds a watched folder", async () => {
    vi.mocked(validateWatchFolder).mockResolvedValue("C:/Users/PC/Inbox");
    render(<SettingsView />);

    await userEvent.type(screen.getByLabelText("Folder path"), " C:/Users/PC/Inbox ");
    await userEvent.click(screen.getByRole("button", { name: "Add folder" }));

    expect(await screen.findByText("C:/Users/PC/Inbox")).toBeInTheDocument();
    expect(validateWatchFolder).toHaveBeenCalledWith(" C:/Users/PC/Inbox ");
    expect(screen.getByLabelText("Folder path")).toHaveValue("");
  });

  it("shows watched folder validation errors", async () => {
    vi.mocked(validateWatchFolder).mockRejectedValue("Watch folder path cannot be empty");
    render(<SettingsView />);

    await userEvent.click(screen.getByRole("button", { name: "Add folder" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Watch folder path cannot be empty",
    );
  });
});
