# AI Inbox Design

Date: 2026-05-06
Status: Ready for user review
Project name: AI Inbox
Repository name: local-ai-inbox
Primary platform: Windows first, cross-platform architecture

## Summary

AI Inbox is a local-first Windows desktop app for Chinese everyday computer users. It turns screenshots, clipboard text, dropped files, watched folders, and reminder-like messages into summaries, todos, tags, reminder suggestions, and searchable cards.

The product should explain itself in one sentence:

> Put screenshots, clipboard text, files, and reminders into AI Inbox. It organizes them into summaries, todos, tags, and searchable cards.

Chinese positioning:

> 把截图、剪贴板、文件和提醒丢进 AI Inbox，AI 自动整理成摘要、待办、标签和可搜索资料卡片。

The project should avoid abstract positioning such as "second brain", "workflow platform", or "personal knowledge management system" in the first screen. Its GitHub README, screenshots, and release page should emphasize concrete functions and visible before/after results.

## Goals

- Let a user install the app, add their first item, and see an organized card within 5 minutes.
- Provide a lightweight capture flow for text, screenshots, clipboard content, files, and watched folders.
- Generate practical output: title, summary, tags, todos, reminder suggestions, source, and searchable text.
- Work in a basic local mode without an API key.
- Become smarter when the user configures an OpenAI-compatible API or Ollama endpoint.
- Store user data locally on the Windows PC by default.
- Keep the first release focused enough to ship and demo clearly.

## Non-Goals

- Do not read or patch WeChat, QQ, TIM, or other chat app databases.
- Do not promise universal system notification capture in the first release.
- Do not build a chatbot as the primary interface.
- Do not build a full note editor or Notion-like workspace.
- Do not build team collaboration, cloud sync, accounts, or billing.
- Do not train models.
- Do not require users to understand vector databases, prompts, or model infrastructure before using the app.

## Target Users

The first release targets Chinese Windows users who collect information all day but lose track of it:

- Students saving screenshots, PDFs, course notes, and deadlines.
- Office workers copying messages, tasks, invoices, files, and meeting notes.
- Content creators saving ideas, screenshots, examples, and publishing tasks.
- Customer support, operations, administrative, and project workers handling frequent small messages.
- Heavy browser, WeChat, QQ, email, and download-folder users.

These users may not know how to configure AI tools, but they understand concrete pain:

- "I copied something important and forgot where it went."
- "I took a screenshot but cannot find it later."
- "Someone mentioned a task in chat and I forgot to follow up."
- "Downloads, desktop files, and screenshots are a mess."
- "I need to search old snippets by meaning, not by filename."

## Core Workflow

The main interaction is "capture into inbox".

1. AI Inbox runs in the Windows tray.
2. The user presses a global shortcut such as `Ctrl+Shift+Space`.
3. A compact capture window appears.
4. The user pastes text, captures the clipboard, drags in files, imports an image, or starts a screenshot capture.
5. The app immediately saves a raw `InboxItem` in local SQLite.
6. A background worker extracts text, OCR content, file metadata, and AI-generated structure.
7. The UI updates the card with a title, summary, tags, todos, reminder suggestions, source, and processing status.
8. The user can search, filter, retry failed processing, create reminders, or open the original content.

The app should prioritize capture reliability. If AI processing fails, the raw item must still be saved and visible.

## MVP Features

### Capture

- Tray app with global shortcut.
- Manual text paste.
- Save current clipboard content.
- Drag-and-drop file import.
- Image and screenshot import.
- Watched folder ingestion for common folders such as Desktop, Downloads, and Screenshots.
- Manual notification text capture by paste or screenshot.

### Organization

- Create one card per captured item.
- Generate or infer:
  - title
  - short summary
  - tags
  - todos
  - reminder suggestions
  - source type
  - source timestamp
  - original text or file path
- Preserve raw content even when enrichment fails.
- Let users retry AI processing.

### Views

- Inbox: all cards in reverse chronological order.
- Today: todos, reminder suggestions, important cards, and recently captured items.
- Pending: items waiting for OCR, text extraction, or AI processing.
- Search: local search across titles, summaries, tags, extracted text, and file names.
- Settings: providers, watched folders, shortcut, privacy, OCR, and storage behavior.

### AI Modes

- Basic mode: works without an API key using local rules, metadata extraction, search, and OCR where available.
- Cloud API mode: supports OpenAI-compatible endpoints so users can configure OpenAI, DeepSeek, Tongyi, Zhipu, or similar services through a base URL, model name, and API key.
- Local model mode: supports Ollama or another OpenAI-compatible local endpoint.

The UI should describe these modes in user terms:

- "No API key: basic sorting and search."
- "Cloud API: better summaries and todos."
- "Ollama: local AI, more private, requires local model setup."

## Notification Scope

The first release includes a reminder-oriented "notification inbox" but does not claim full system notification capture.

Included:

- Extract reminder suggestions from captured text, screenshots, and files.
- Let users set "remind me later" actions such as 30 minutes later, tonight, tomorrow morning, or a custom time.
- Show reminders in Today.
- Support manual capture of notification text or notification screenshots.

Deferred:

- Full Windows notification history capture.
- Deep WeChat, QQ, browser, or email integration.
- Automatic message reading from third-party app databases.

This keeps the product promise honest while still giving users the useful "AI helps me not forget things" experience.

## Architecture

Use Tauri for the desktop shell, React and TypeScript for the UI, Rust for native integration and background services, and SQLite for local storage.

### Modules

Capture layer:

- Owns global shortcut, tray actions, clipboard capture, screenshot/image import, drag-and-drop import, watched folders, and manual text entry.
- Converts all sources into raw capture records.

Ingestion layer:

- Normalizes source-specific content into `InboxItem`.
- Extracts readable text where possible.
- Stores original paths and metadata.
- Marks items as `pending`, `processed`, or `failed`.

AI processing layer:

- Runs asynchronously after capture.
- Calls the selected provider.
- Produces structured enrichment: title, summary, tags, todos, reminder suggestions, and importance.
- Supports retries and provider switching.

Storage layer:

- Uses SQLite for cards, extracted text, tags, todos, reminders, processing state, and provider metadata.
- Keeps attachments as local references by default.
- Offers an optional archive-copy setting for users who want AI Inbox to preserve file copies.

UI layer:

- Presents Inbox, Today, Pending, Search, and Settings.
- Shows processing state clearly.
- Never blocks capture on AI processing.

## Data Model

Initial entities:

- `InboxItem`: id, source type, source label, title, summary, extracted text, original text, file path, created time, updated time, status, importance, error message.
- `Tag`: id, name, color.
- `InboxItemTag`: item id, tag id.
- `Todo`: id, item id, text, completed, due time, created time.
- `Reminder`: id, item id, text, remind time, status.
- `Attachment`: id, item id, path, mime type, size, hash, archived path.
- `ProcessingJob`: id, item id, job type, status, attempts, provider, error message, created time, updated time.
- `ProviderConfig`: provider type, base URL, model, encrypted credential reference, enabled state.

Search can start with SQLite full-text search over title, summary, extracted text, original text, file names, and tags. Vector search can be added later after the basic product loop proves useful.

## Error Handling

- Capture failures should show a clear toast and keep the capture window open.
- AI failures should mark the card as failed and expose a retry action.
- OCR failures should preserve the image and show that text extraction failed.
- File read failures should preserve the file path and error reason.
- Watched folder failures should not disable other capture methods.
- Provider failures should not delete or hide captured items.
- API keys should never appear in logs, exports, screenshots, or issue templates.

## Privacy

- Store data locally by default.
- Make cloud AI optional and explicit.
- Explain which content is sent to the configured cloud provider before enabling it.
- Support a basic mode that does not require network access.
- Store API keys in the OS credential store when possible. If a fallback config is needed, encrypt or clearly warn before storing secrets.
- Provide a "local-only mode" switch that disables cloud calls.

## Testing

Unit tests:

- Source normalization.
- AI response schema parsing.
- Todo and reminder extraction rules.
- Provider configuration validation.
- SQLite CRUD and migration behavior.

Integration tests:

- Text capture to card.
- Clipboard capture to card.
- Image import with OCR fallback behavior.
- File drag-and-drop import.
- Watched folder ingestion.
- AI processing success, failure, and retry.
- Local-only mode blocks cloud calls.

Manual desktop test script:

- Install app on Windows.
- Launch tray app.
- Trigger global shortcut.
- Capture clipboard text.
- Import screenshot.
- Drag in a PDF or document.
- Enable watched folder.
- Search for a captured item.
- Create and trigger a reminder.
- Switch provider modes.

## Open Source Positioning

The GitHub project should be direct and function-first.

Recommended repository name:

- `local-ai-inbox`

Recommended display name:

- AI Inbox

README first screen:

```md
# AI Inbox

A local-first Windows app that turns screenshots, clipboard text, files, and reminders into summaries, todos, tags, and searchable cards.

把截图、剪贴板、文件和提醒丢进来，AI 自动整理成摘要、待办、标签和可搜索资料卡片。
```

Feature bullets:

- Copy anything, press a shortcut, save it to your AI Inbox.
- Drop screenshots, images, PDFs, Word docs, and downloaded files.
- Extract text with OCR.
- Generate summaries, tags, todos, and reminder suggestions.
- Search everything locally.
- Works without an API key; gets smarter with OpenAI-compatible APIs or Ollama.
- Your data stays on your Windows PC.

Chinese feature bullets:

- 复制任何内容，按快捷键收进 AI Inbox。
- 拖入截图、图片、PDF、Word、下载文件。
- 自动 OCR 识别文字。
- 自动生成摘要、标签、待办和提醒建议。
- 本地搜索所有资料。
- 没有 API Key 也能基础整理；接入云 API 或 Ollama 后更聪明。
- 数据保存在你的 Windows 电脑上。

README assets should show function, not vague concepts:

- GIF: copy chat or webpage text, press shortcut, generate card with summary and todos.
- GIF: screenshot a message or notification, OCR it, create reminder suggestion.
- Screenshot: Inbox card stream.
- Screenshot: Today view with todos and reminders.
- Before/after image: messy desktop/downloads/screenshots versus AI Inbox cards.

## Release Strategy

First public release:

- Windows portable build or installer.
- Clear README with GIFs.
- "No API key required" path.
- "Bring your own API key" path.
- "Use Ollama" path for local model users.
- Known limitations section that clearly says full system notification capture and chat database integration are not in the first release.

Early GitHub issues should invite practical contributions:

- Add OCR engines.
- Add file extractors.
- Add AI provider presets.
- Improve Windows notification integration.
- Improve Chinese prompts and tagging.
- Add internationalization.
- Add macOS/Linux support after Windows MVP stabilizes.

## Success Criteria

The MVP is successful when:

- A first-time Windows user can add text, an image, and a file without reading long docs.
- Captured items appear immediately even if AI processing is slow or unavailable.
- At least one demo GIF makes the value obvious in under 10 seconds.
- Search finds previously captured text, summaries, and file names.
- Today view shows useful todos or reminder suggestions from real captured content.
- Users can run the app in basic mode without an API key.
- Advanced users can configure an OpenAI-compatible endpoint or Ollama.
