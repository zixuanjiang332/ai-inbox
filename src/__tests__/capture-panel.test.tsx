import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CapturePanel from "../components/CapturePanel";

describe("CapturePanel", () => {
  it("submits non-empty text", async () => {
    const onCaptureText = vi.fn().mockResolvedValue(undefined);
    render(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.type(screen.getByLabelText("Capture text"), "今晚提醒我交周报");
    await userEvent.click(screen.getByRole("button", { name: "Save text" }));

    expect(onCaptureText).toHaveBeenCalledWith("今晚提醒我交周报");
  });

  it("disables submit when text is empty", () => {
    render(<CapturePanel onCaptureText={vi.fn()} busy={false} />);
    expect(screen.getByRole("button", { name: "Save text" })).toBeDisabled();
  });

  it("disables import files when no handler is provided", () => {
    render(<CapturePanel onCaptureText={vi.fn()} busy={false} />);

    expect(screen.getByRole("button", { name: "Import files" })).toBeDisabled();
  });

  it("keeps text when capture reports failure", async () => {
    const onCaptureText = vi.fn().mockResolvedValue(false);
    render(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.type(screen.getByLabelText("Capture text"), "保留这段失败的输入");
    await userEvent.click(screen.getByRole("button", { name: "Save text" }));

    expect(screen.getByLabelText("Capture text")).toHaveValue("保留这段失败的输入");
  });

  it("calls import files with an empty path list placeholder when handler is provided", async () => {
    const onImportFiles = vi.fn();
    render(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import files" }));

    expect(onImportFiles).toHaveBeenCalledWith([]);
  });
});
