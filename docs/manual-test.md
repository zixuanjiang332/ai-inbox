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
- Command Center v2 shows Ask, Transform, Find, Batch, and Today modes.
- Command Center scope can target current text, selected cards, all cards, today, or pending items.
- Saved actions load, can be selected, and do not require retyping common prompts.
- A proposal that changes or archives content requires confirmation before applying.
- Selecting multiple cards shows a selection bar, can open Command Center with selected scope, and can archive selected cards.
- Selecting failed cards allows retrying selected failed items.
- Today view shows important items, todos, or reminder suggestions.
- Reminder preview sends a local notification when notification permission is available.
- Settings view shows AI provider, privacy, and watched-folder controls.
- Settings loads and saves provider mode, base URL, model, local-only mode, and provider-sending consent.
- Local-only mode text is visible in Settings.
- Local-only mode blocks provider execution even when a provider is configured.
- Provider setup test reports success for valid local/basic setup and actionable failure for missing endpoint/model/key.
- Provider sending consent must be enabled before captured text can be sent to a configured external provider.
- Watched-folder settings persist after app restart.
- Watched-folder scan imports new files and reports duplicate-import skips.
- Detail panel shows import metadata including file name, extension, size, hash, imported time, and duplicate link when available.
- Activity feed shows capture/import/OCR/processing/provider/watch progress, failures, and an Open Pending action for failed processing.
- First-run checklist persists completed items after app reload.
- Release build does not open an extra Windows terminal window.
- Desktop and mobile-width layouts have no overlapping text or missing navigation labels.
