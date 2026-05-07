# AI Inbox

Local-first Windows inbox for screenshots, clipboard text, files, images, and reminders.

本地优先的 Windows 信息收集箱：把截图、剪贴板、文件、图片和提醒整理成可搜索卡片。

## What It Does

- Capture pasted text, clipboard content, imported files, watched folders, and images.
- Extract image text with local OCR.
- Generate local summaries, tags, todos, reminder suggestions, and searchable cards.
- Process pending and failed captures automatically, with retry controls when something fails.
- Edit card title and summary, complete todos, archive finished cards, and delete noise.
- Use Today to focus on open todos, scheduled reminders, and high-priority cards.
- Filter search by status, source, importance, todos, and reminders.
- Use Command Center v2 to ask, transform, find, batch-process selected cards, or summarize today.
- Select multiple cards and run batch commands, archive selected cards, or retry selected failed items.
- Save custom assistant actions and reuse built-in actions with command history.
- Track capture, import, OCR, watched-folder, processing, and provider work in an activity feed.
- Inspect import metadata such as file name, extension, size, modified time, hash, and duplicates.
- Keep original captures on your Windows PC by default.
- Save provider settings for OpenAI-compatible and Ollama endpoints, test configuration, and only send text after explicit consent.
- Persist watched-folder setup with scan status and duplicate-import skipping.

## 它能做什么

- 收集粘贴文本、剪贴板内容、导入文件、监听文件夹和图片。
- 使用本地 OCR 提取图片文字。
- 生成本地摘要、标签、待办、提醒建议和可搜索卡片。
- 自动处理待处理和失败的收集内容，失败后可以一键重试。
- 编辑卡片标题和摘要、完成待办、归档已处理内容、删除噪音。
- 在今日页聚焦未完成待办、已安排提醒和高优先级内容。
- 按状态、来源、重要程度、待办和提醒筛选搜索结果。
- 使用命令中心 v2 提问、转换内容、查找信息、批量处理已选卡片或总结今日重点。
- 多选卡片后批量运行命令、归档已选卡片，或重试已选失败项目。
- 保存自定义助手动作，并复用内置动作和命令历史。
- 通过活动流查看收集、导入、OCR、监听文件夹、处理队列和服务商调用进度。
- 在详情页查看导入元数据，包括文件名、扩展名、大小、修改时间、哈希和重复项。
- 默认把原始内容保留在你的 Windows 电脑上。
- 保存 OpenAI 兼容接口和 Ollama 端点配置，可以测试配置，并且只有明确同意后才发送文本。
- 持久保存监听文件夹配置，展示扫描状态并跳过重复导入。

## Why Local-First

AI Inbox is designed for personal capture, private notes, chat snippets, receipts, screenshots, and work reminders. Local-first behavior makes the MVP useful before any cloud account, sync service, or provider key exists.

## 为什么本地优先

AI Inbox 面向个人收集、私密笔记、聊天片段、票据截图和工作提醒。本地优先让它在没有云账号、同步服务或模型密钥时也能直接使用。

## Install

Download the latest Windows build from [GitHub Releases](https://github.com/zixuanjiang332/ai-inbox/releases).

## 安装

从 [GitHub Releases](https://github.com/zixuanjiang332/ai-inbox/releases) 下载最新 Windows 版本。

## Current MVP Scope

- Windows-first Tauri desktop app.
- Local SQLite storage.
- Manual text capture.
- Clipboard capture.
- File import.
- Image OCR import.
- Persisted watched-folder settings, manual scans, scan history, and duplicate detection.
- Local rule enrichment.
- Automatic processing queue and failed-item retry.
- Durable card actions: edit, todo completion, archive, delete.
- Due reminder polling and notification preview.
- Search filters, selected-card batch actions, and Command Center v2 modes/scopes.
- Saved assistant actions, typed proposals, and destructive-action confirmation.
- Import metadata panel and activity feed.
- First-run checklist for local-first setup.
- Tray restore with `Ctrl+Shift+Space`.
- Persisted OpenAI-compatible and Ollama provider controls with local-only guard and provider test.

## Screenshots

The release build expects screenshots under `docs/screenshots/`. See [docs/screenshots/README.md](docs/screenshots/README.md) for the planned screenshot slots.

## Known Limitations

- WeChat, QQ, and TIM database reading are not implemented.
- Universal system notification capture is not implemented.
- Cloud sync is not implemented.
- Team collaboration is not implemented.
- A full note editor is not implemented.

## Roadmap

- v0.3: useful local assistant baseline, actionable cards, command center, persistent settings, polished UI.
- v0.4: command center v2, selected-card batch actions, provider setup, saved actions, watched-folder persistence, import metadata, and activity feed.
- v0.5: packaging polish, real screenshots/GIFs, issue templates, and contributor docs.

## Development

```bash
npm install
npm run verify
npm run build
npm run test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:dev
```
