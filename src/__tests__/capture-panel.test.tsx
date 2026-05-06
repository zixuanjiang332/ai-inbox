import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { open } from "@tauri-apps/plugin-dialog";
import CapturePanel from "../components/CapturePanel";

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

describe("CapturePanel", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it("captures non-empty clipboard text", async () => {
    vi.mocked(navigator.clipboard.readText).mockResolvedValue("  copied reminder  ");
    const onCaptureText = vi.fn().mockResolvedValue(undefined);
    render(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureText).toHaveBeenCalledWith("copied reminder");
  });

  it("ignores empty clipboard text", async () => {
    vi.mocked(navigator.clipboard.readText).mockResolvedValue("   ");
    const onCaptureText = vi.fn();
    render(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureText).not.toHaveBeenCalled();
  });

  it("reports clipboard read failures", async () => {
    vi.mocked(navigator.clipboard.readText).mockRejectedValue(new Error("denied"));
    const onCaptureText = vi.fn();
    const onCaptureError = vi.fn();
    render(
      <CapturePanel
        onCaptureText={onCaptureText}
        onCaptureError={onCaptureError}
        busy={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureText).not.toHaveBeenCalled();
    expect(onCaptureError).toHaveBeenCalledWith("Could not read clipboard.");
  });

  it("reports unsupported clipboard reads", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    const onCaptureError = vi.fn();
    render(
      <CapturePanel
        onCaptureText={vi.fn()}
        onCaptureError={onCaptureError}
        busy={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureError).toHaveBeenCalledWith("Could not read clipboard.");
  });

  it("calls import files with selected paths when handler is provided", async () => {
    const onImportFiles = vi.fn();
    vi.mocked(open).mockResolvedValue(["C:/tmp/one.pdf", "C:/tmp/two.txt"]);
    render(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import files" }));

    expect(open).toHaveBeenCalledWith({ multiple: true, directory: false });
    expect(onImportFiles).toHaveBeenCalledWith(["C:/tmp/one.pdf", "C:/tmp/two.txt"]);
  });

  it("imports file paths exposed during drop", () => {
    const onImportFiles = vi.fn();
    const file = new File(["content"], "note.txt", { type: "text/plain" });
    Object.defineProperty(file, "path", {
      value: "C:/tmp/note.txt",
    });
    render(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    fireEvent.drop(screen.getByLabelText("Capture text").closest("form")!, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(onImportFiles).toHaveBeenCalledWith(["C:/tmp/note.txt"]);
  });

  it("ignores browser-only relative paths during drop", () => {
    const onImportFiles = vi.fn();
    const file = new File(["content"], "note.txt", { type: "text/plain" });
    Object.defineProperty(file, "webkitRelativePath", {
      value: "folder/note.txt",
    });
    render(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    fireEvent.drop(screen.getByLabelText("Capture text").closest("form")!, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(onImportFiles).not.toHaveBeenCalled();
  });

  it("ignores relative nonstandard file paths during drop", () => {
    const onImportFiles = vi.fn();
    const file = new File(["content"], "note.txt", { type: "text/plain" });
    Object.defineProperty(file, "path", {
      value: "folder/note.txt",
    });
    render(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    fireEvent.drop(screen.getByLabelText("Capture text").closest("form")!, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(onImportFiles).not.toHaveBeenCalled();
  });
});
