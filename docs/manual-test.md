# AI Inbox Manual Test Script

Run these checks on Windows before publishing a release.

## Setup

```bash
npm install
npm run tauri:dev
```

## Checks

- App launches as AI Inbox.
- Inbox view appears with capture panel.
- Manual text capture accepts sample text: `重要：明天提醒我提交发票，并整理会议待办。`
- Manual text capture saves an item.
- Clipboard capture saves copied text.
- File import saves file metadata.
- Image OCR import saves extracted text.
- Pending view shows unprocessed or failed items.
- Process item changes a pending item to processed; Retry processing handles failed items.
- Search finds a captured item by title, summary, or extracted text.
- Today view shows important items, todos, or reminder suggestions.
- Settings view shows AI provider, privacy, and watched-folder controls.
- Local-only mode text is visible in Settings.
