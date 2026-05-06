import { describe, expect, it } from "vitest";
import { createOcrCaptureText } from "../lib/ocr";

describe("createOcrCaptureText", () => {
  it("formats extracted text with source context", () => {
    const text = createOcrCaptureText(
      "C:/Users/PC/Pictures/screenshot.png",
      "请明天提醒我交材料",
    );

    expect(text).toContain("Image: screenshot.png");
    expect(text).toContain("请明天提醒我交材料");
  });
});
