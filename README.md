# AI Inbox

A local-first Windows app that turns screenshots, clipboard text, files, and reminders into summaries, todos, tags, and searchable cards.

把截图、剪贴板、文件和提醒丢进来，AI 自动整理成摘要、待办、标签和可搜索资料卡片。

## What It Does

- Capture pasted text and save clipboard text from the Inbox UI.
- Track screenshots, images, PDFs, Word docs, and downloaded files with local metadata.
- Extract text from images with OCR.
- Generate summaries, tags, todos, and reminder suggestions.
- Search everything locally.
- Press `Ctrl+Shift+Space` to bring AI Inbox back from the tray.
- Preview OpenAI-compatible API and Ollama provider controls while local-only processing remains the default.
- Keeps your data on your Windows PC by default.

## Current MVP Scope

- Windows-first Tauri desktop app.
- Local SQLite storage.
- Manual text capture.
- Clipboard capture.
- File import.
- Image OCR import.
- Watched-folder settings.
- Local rule enrichment.
- Preview OpenAI-compatible and Ollama provider controls.

## Not In The First Release

- WeChat, QQ, or TIM database reading.
- Universal system notification capture.
- Cloud sync.
- Team collaboration.
- Full note editor.

## Development

```bash
npm install
npm run verify
npm run build
npm run test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:dev
```
