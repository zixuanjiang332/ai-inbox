export function createOcrCaptureText(path: string, extractedText: string): string {
  const fileName = path.split(/[\\/]/).pop() || "image";

  return `Image: ${fileName}\nPath: ${path}\n\nExtracted text:\n${extractedText.trim()}`;
}
