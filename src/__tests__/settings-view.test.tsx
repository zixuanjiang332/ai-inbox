import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SettingsView from "../components/SettingsView";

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
});
