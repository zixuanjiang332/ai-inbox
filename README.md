# AI Inbox

Local-first Windows inbox for screenshots, clipboard text, files, images, and reminders.

本地优先的 Windows 信息收集箱：把截图、剪贴板、文件、图片和提醒整理成可搜索卡片。

## What It Does

- Capture pasted text, clipboard content, files, and images.
- Extract image text with local OCR.
- Generate local summaries, tags, todos, reminder suggestions, and searchable cards.
- Keep original captures on your Windows PC by default.
- Search titles, summaries, tags, todos, reminders, source labels, file paths, and extracted text.
- Preview OpenAI-compatible and Ollama provider settings while local-only mode stays the default.

## 它能做什么

- 收集粘贴文本、剪贴板内容、文件和图片。
- 使用本地 OCR 提取图片文字。
- 生成本地摘要、标签、待办、提醒建议和可搜索卡片。
- 默认把原始内容保留在你的 Windows 电脑上。
- 搜索标题、摘要、标签、待办、提醒、来源、文件路径和提取文本。
- 预览 OpenAI 兼容接口与 Ollama 配置，同时默认保持仅本地模式。

## Why Local-First

AI Inbox is designed for personal capture, private notes, chat snippets, receipts, screenshots, and work reminders. Local-first behavior makes the MVP useful before any cloud account, sync service, or provider key exists.

## 为什么本地优先

AI Inbox 面向个人收集、私密笔记、聊天片段、票据截图和工作提醒。本地优先让它在没有云账号、同步服务或模型密钥时也能直接使用。

## Install

Download the latest Windows build from [GitHub Releases](https://github.com/zixuanjiang332/ai-inbox/releases).

## 安装

从 [GitHub Releases](https://github.com/zixuanjiang332/ai-inbox/releases) 下载最新 Windows 版本。

## Screenshots

Screenshots will be refreshed for v0.2 after the bilingual UI lands:

- Inbox capture and card list
- Search view
- Settings language and privacy controls

## Current MVP Scope

- Windows-first Tauri desktop app.
- Local SQLite storage.
- Manual text capture.
- Clipboard capture.
- File import.
- Image OCR import.
- Watched-folder settings.
- Local rule enrichment.
- Tray restore with `Ctrl+Shift+Space`.
- Preview OpenAI-compatible and Ollama provider controls.

## Known Limitations

- WeChat, QQ, and TIM database reading are not implemented.
- Universal system notification capture is not implemented.
- Cloud sync is not implemented.
- Team collaboration is not implemented.
- A full note editor is not implemented.

## Roadmap

- v0.2: bilingual UI, clearer onboarding, shadcn-inspired local UI primitives.
- v0.3: stronger provider execution, richer import metadata, better watched-folder runtime.
- v0.4: packaging polish, screenshots, issue templates, and contributor docs.

## Development

```bash
npm install
npm run verify
npm run build
npm run test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:dev
```
