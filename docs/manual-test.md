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
- Manual text capture saves an item.
- Clipboard capture saves copied text.
- File import saves file metadata.
- Image OCR import saves extracted text.
- Pending view shows unprocessed or failed items.
- Retry processing changes a pending item to processed.
- Search finds a captured item by title, summary, or extracted text.
- Today view shows important items, todos, or reminder suggestions.
- Settings view shows AI provider, privacy, and watched-folder controls.
- Local-only mode text is visible in Settings.
