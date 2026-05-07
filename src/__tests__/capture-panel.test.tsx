import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { createWorker } from "tesseract.js";
import CapturePanel from "../components/CapturePanel";
import { renderWithI18n } from "../test/renderWithI18n";

type MockTesseractWorker = Awaited<ReturnType<typeof createWorker>>;

vi.mock("@tauri-apps/plugin-dialog", () => ({
  open: vi.fn(),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  readFile: vi.fn(),
}));

vi.mock("tesseract.js", () => ({
  createWorker: vi.fn(),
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
    renderWithI18n(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.type(screen.getByLabelText("Capture text"), "今晚提醒我交周报");
    await userEvent.click(screen.getByRole("button", { name: "Save text" }));

    expect(onCaptureText).toHaveBeenCalledWith("今晚提醒我交周报");
  });

  it("disables submit when text is empty", () => {
    renderWithI18n(<CapturePanel onCaptureText={vi.fn()} busy={false} />);
    expect(screen.getByRole("button", { name: "Save text" })).toBeDisabled();
  });

  it("disables import files when no handler is provided", () => {
    renderWithI18n(<CapturePanel onCaptureText={vi.fn()} busy={false} />);

    expect(screen.getByRole("button", { name: "Import files" })).toBeDisabled();
  });

  it("disables image OCR when no handler is provided", () => {
    renderWithI18n(<CapturePanel onCaptureText={vi.fn()} busy={false} />);

    expect(screen.getByRole("button", { name: "Import image OCR" })).toBeDisabled();
  });

  it("keeps text when capture reports failure", async () => {
    const onCaptureText = vi.fn().mockResolvedValue(false);
    renderWithI18n(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.type(screen.getByLabelText("Capture text"), "保留这段失败的输入");
    await userEvent.click(screen.getByRole("button", { name: "Save text" }));

    expect(screen.getByLabelText("Capture text")).toHaveValue("保留这段失败的输入");
  });

  it("captures non-empty clipboard text", async () => {
    vi.mocked(navigator.clipboard.readText).mockResolvedValue("  copied reminder  ");
    const onCaptureText = vi.fn().mockResolvedValue(undefined);
    renderWithI18n(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureText).toHaveBeenCalledWith("copied reminder", {
      sourceType: "clipboard",
      sourceLabel: "Clipboard",
    });
  });

  it("ignores empty clipboard text", async () => {
    vi.mocked(navigator.clipboard.readText).mockResolvedValue("   ");
    const onCaptureText = vi.fn();
    renderWithI18n(<CapturePanel onCaptureText={onCaptureText} busy={false} />);

    await userEvent.click(screen.getByRole("button", { name: "Save clipboard" }));

    expect(onCaptureText).not.toHaveBeenCalled();
  });

  it("reports clipboard read failures", async () => {
    vi.mocked(navigator.clipboard.readText).mockRejectedValue(new Error("denied"));
    const onCaptureText = vi.fn();
    const onCaptureError = vi.fn();
    renderWithI18n(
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
    renderWithI18n(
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
    renderWithI18n(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import files" }));

    expect(open).toHaveBeenCalledWith({ multiple: true, directory: false });
    expect(onImportFiles).toHaveBeenCalledWith(["C:/tmp/one.pdf", "C:/tmp/two.txt"]);
  });

  it("ignores image OCR picker cancellation", async () => {
    const onCaptureOcrText = vi.fn();
    vi.mocked(open).mockResolvedValue(null);
    renderWithI18n(
      <CapturePanel
        onCaptureText={vi.fn()}
        onCaptureOcrText={onCaptureOcrText}
        busy={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import image OCR" }));

    expect(open).toHaveBeenCalledWith({
      multiple: false,
      directory: false,
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }],
    });
    expect(readFile).not.toHaveBeenCalled();
    expect(createWorker).not.toHaveBeenCalled();
    expect(onCaptureOcrText).not.toHaveBeenCalled();
  });

  it("resets OCR busy state after image picker cancellation", async () => {
    let resolveOpen: (value: string | string[] | null) => void = () => {};
    const openPromise = new Promise<string | string[] | null>((resolve) => {
      resolveOpen = resolve;
    });
    vi.mocked(open).mockReturnValue(openPromise);
    renderWithI18n(
      <CapturePanel
        onCaptureText={vi.fn()}
        onCaptureOcrText={vi.fn()}
        busy={false}
      />,
    );

    const button = screen.getByRole("button", { name: "Import image OCR" });
    await userEvent.click(button);
    expect(button).toBeDisabled();

    resolveOpen(null);
    await waitFor(() => expect(button).not.toBeDisabled());
  });

  it("captures OCR text from a selected image", async () => {
    const worker = {
      recognize: vi.fn().mockResolvedValue({ data: { text: "  请明天提醒我交材料  " } }),
      terminate: vi.fn().mockResolvedValue(undefined),
    };
    const onCaptureOcrText = vi.fn().mockResolvedValue(undefined);
    const imageBytes = new Uint8Array([137, 80, 78, 71]);
    vi.mocked(open).mockResolvedValue("C:/Users/PC/Pictures/screenshot.png");
    vi.mocked(readFile).mockResolvedValue(imageBytes);
    vi.mocked(createWorker).mockResolvedValue(worker as unknown as MockTesseractWorker);
    renderWithI18n(
      <CapturePanel
        onCaptureText={vi.fn()}
        onCaptureOcrText={onCaptureOcrText}
        busy={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import image OCR" }));

    expect(readFile).toHaveBeenCalledWith("C:/Users/PC/Pictures/screenshot.png");
    expect(createWorker).toHaveBeenCalledWith("chi_sim+eng", undefined, {
      workerPath: "/vendor/tesseract/worker.min.js",
      corePath: "/vendor/tesseract-core",
      langPath: "/vendor/tessdata/4.0.0_best_int",
      workerBlobURL: false,
      gzip: true,
      cacheMethod: "write",
    });
    const recognizedImage = worker.recognize.mock.calls[0][0];
    expect(recognizedImage).toBeInstanceOf(Blob);
    expect(typeof recognizedImage).not.toBe("string");
    expect(worker.terminate).toHaveBeenCalled();
    expect(onCaptureOcrText).toHaveBeenCalledWith(
      expect.stringContaining("Image: screenshot.png"),
      { sourceType: "image", sourceLabel: "Image OCR" },
    );
    expect(onCaptureOcrText).toHaveBeenCalledWith(
      expect.stringContaining("请明天提醒我交材料"),
      { sourceType: "image", sourceLabel: "Image OCR" },
    );
  });

  it("reports OCR failures and terminates the worker", async () => {
    const worker = {
      recognize: vi.fn().mockRejectedValue(new Error("ocr failed")),
      terminate: vi.fn().mockResolvedValue(undefined),
    };
    const onCaptureOcrText = vi.fn();
    const onCaptureError = vi.fn();
    vi.mocked(open).mockResolvedValue("C:/Users/PC/Pictures/screenshot.png");
    vi.mocked(readFile).mockResolvedValue(new Uint8Array([137, 80, 78, 71]));
    vi.mocked(createWorker).mockResolvedValue(worker as unknown as MockTesseractWorker);
    renderWithI18n(
      <CapturePanel
        onCaptureText={vi.fn()}
        onCaptureOcrText={onCaptureOcrText}
        onCaptureError={onCaptureError}
        busy={false}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Import image OCR" }));

    expect(onCaptureOcrText).not.toHaveBeenCalled();
    expect(onCaptureError).toHaveBeenCalledWith("Could not read image text.");
    expect(worker.terminate).toHaveBeenCalled();
  });

  it("imports file paths exposed during drop", () => {
    const onImportFiles = vi.fn();
    const file = new File(["content"], "note.txt", { type: "text/plain" });
    Object.defineProperty(file, "path", {
      value: "C:/tmp/note.txt",
    });
    renderWithI18n(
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
    renderWithI18n(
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
    renderWithI18n(
      <CapturePanel onCaptureText={vi.fn()} onImportFiles={onImportFiles} busy={false} />,
    );

    fireEvent.drop(screen.getByLabelText("Capture text").closest("form")!, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(onImportFiles).not.toHaveBeenCalled();
  });

  it("renders Chinese capture actions", () => {
    renderWithI18n(<CapturePanel onCaptureText={vi.fn()} busy={false} />, {
      languagePreference: "zh-CN",
    });

    expect(screen.getByLabelText("收集文本")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "保存文本" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "保存剪贴板" })).toBeInTheDocument();
  });
});
