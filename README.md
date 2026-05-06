# AI Inbox

A local-first Windows app that turns screenshots, clipboard text, files, and reminders into summaries, todos, tags, and searchable cards.

把截图、剪贴板、文件和提醒丢进来，AI 自动整理成摘要、待办、标签和可搜索资料卡片。

## What It Does

- Copy anything, press a shortcut, save it to your AI Inbox.
- Drop screenshots, images, PDFs, Word docs, and downloaded files.
- Extract text from images with OCR.
- Generate summaries, tags, todos, and reminder suggestions.
- Search everything locally.
- Works without an API key; gets smarter with OpenAI-compatible APIs or Ollama.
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
- OpenAI-compatible and Ollama provider settings.

## Not In The First Release

- WeChat, QQ, or TIM database reading.
- Universal system notification capture.
- Cloud sync.
- Team collaboration.
- Full note editor.

## Development

```bash
npm install
npm run build
npm run test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:dev
```
