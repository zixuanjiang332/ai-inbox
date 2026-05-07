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
- A success toast appears after text or clipboard capture.
- Clipboard capture saves copied text.
- File import saves file metadata.
- Image OCR import saves extracted text.
- Pending view shows unprocessed or failed items.
- New pending captures are queued for processing automatically.
- Process item changes a pending item to processed; Retry processing and Retry all handle failed items.
- Detail panel opens from a card, saves edited title and summary, and shows original content.
- Todo checkboxes update completion without reloading.
- Archive removes a card from active views; Delete removes noisy captures.
- Search finds a captured item by title, summary, or extracted text.
- Search filters by status, source, importance, todo presence, and reminder presence.
- Command Center opens from the top bar and can clean text, summarize text, search, and summarize today.
- Today view shows important items, todos, or reminder suggestions.
- Reminder preview sends a local notification when notification permission is available.
- Settings view shows AI provider, privacy, and watched-folder controls.
- Settings loads and saves provider mode, base URL, model, local-only mode, and provider-sending consent.
- Local-only mode text is visible in Settings.
- Release build does not open an extra Windows terminal window.
- Desktop and mobile-width layouts have no overlapping text or missing navigation labels.
