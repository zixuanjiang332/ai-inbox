# AI Inbox v0.2.0 i18n and UI Refresh Design

## Summary

AI Inbox v0.2.0 will upgrade the project from a functional MVP into a more approachable open-source product. The release combines app UI improvements with GitHub-facing documentation updates so visitors and first-time users see the same clear value proposition: a local-first Windows inbox that captures text, clipboard content, files, images, and reminders, then organizes them into searchable summaries, todos, tags, and reminder cards.

The accepted direction is a lightweight shadcn-inspired tool interface, system-language-aware bilingual support, contextual help cards, and a clearer README.

## Goals

- Add Chinese and English UI support.
- Default to the system language while allowing manual selection in Settings.
- Replace hard-coded English strings in primary app views with localized messages.
- Improve the app's visual quality using local UI primitives inspired by shadcn/ui.
- Make first-use behavior easier to understand with dismissible contextual help cards.
- Update the README for open-source discovery, installation, privacy expectations, and roadmap clarity.
- Keep the implementation small enough for the current Vite + React + Tauri architecture.

## Non-Goals

- Do not migrate the project to Tailwind CSS.
- Do not adopt the full shadcn CLI or Radix component stack in this release.
- Do not add cloud sync, account systems, team collaboration, or a full note editor.
- Do not implement multi-language content beyond Simplified Chinese and English.
- Do not display Chinese and English simultaneously inside the app UI by default.

## Product Scope

This release covers both in-app experience and GitHub presentation.

In the app, users should understand what each view does without reading the README. Inbox explains capture paths, Today explains reminders and actionable cards, Pending explains failed or waiting processing, Search explains what is searchable, and Settings explains language, privacy, providers, and watched folders.

On GitHub, the README should be bilingual enough for Chinese and English readers to understand the product quickly. The README should include a concise pitch, current feature list, installation entry points, privacy notes, screenshot slots for the key views, current MVP limitations, and roadmap.

## UX Direction

The chosen UI direction is "shadcn tool console": restrained, clean, and professional. The app should feel like a focused desktop productivity tool rather than a marketing page. The design should use:

- A stable sidebar and main content layout.
- Fine borders, low-radius cards, clear spacing, muted supporting text, and strong focus states.
- Dark primary actions, outline secondary actions, muted disabled states, and clear destructive/error states.
- Cards only for actual panels, lists, repeated items, and help blocks.
- No decorative gradient blobs, oversized heroes, or landing-page composition inside the app.

The current two-column desktop model remains, but the content hierarchy will improve: page header, contextual help card, primary task panel, then item lists or empty state.

## UI Components

Add a small local component layer under `src/components/ui/`:

- `Button`
- `Card`
- `Badge`
- `Alert`
- `Tabs`
- `Input`
- `Textarea`
- `Select`
- `EmptyState`
- `HelpCard`

These components are not a copy of shadcn source. They are local React components styled through the existing CSS pipeline. They should support the variants needed by the current app: primary, secondary, outline, ghost, destructive, muted, and disabled.

Existing feature components should gradually consume these primitives:

- `Sidebar`
- `CapturePanel`
- `ItemCard`
- `InboxView`
- `TodayView`
- `PendingView`
- `SearchView`
- `SettingsView`

Settings should become easier to scan by grouping language, provider, privacy, and watched folders into clearer section cards or tabs.

## Internationalization

Use a lightweight local i18n system:

- `src/i18n/messages.ts` contains `zh-CN` and `en-US` messages.
- `src/i18n/I18nProvider.tsx` detects the system language, loads the user preference, and exposes the active language.
- `src/i18n/useI18n.ts` exposes a `t(key)` helper and language controls.
- Settings offers `System`, `中文`, and `English`.
- User language preference is persisted in `localStorage`.

Language resolution:

1. If the user selected `zh-CN` or `en-US`, use it.
2. If the user selected `system` or has no saved preference, use `navigator.language`.
3. If the system language starts with `zh`, use `zh-CN`.
4. Otherwise use `en-US`.

The app should render only the active language, not Chinese and English side by side.

## Copy Strategy

App copy should be task-oriented and concrete. It should explain what the user can do next, not describe the product abstractly.

Examples:

- Inbox: explain that users can paste chat notes, import images for OCR, save clipboard text, or import files.
- Pending: explain that items here are waiting for OCR, extraction, or enrichment; failed items can be retried while original content remains local.
- Settings: explain that local-only processing is the default and provider calls require explicit configuration.
- Empty states: give the next action, such as importing a file, pasting text, or adding a watched folder.

Errors and statuses should also be localized, including capture failures, import failures, pending status, processed status, failed status, and reminder preset labels.

## Contextual Help Cards

Each major view may show a contextual help card near the top of the page or in its empty state. The card should be dismissible and not block the main workflow.

Dismissed help-card state may be stored in `localStorage` by stable card id. Dismissing a Chinese card should also dismiss the equivalent English card because the concept is the same.

The help card should usually include:

- A short title.
- One concise paragraph.
- One to three next-step chips or bullet-like actions.
- Optional secondary action when relevant, such as opening Settings.

## README and GitHub Presentation

The README should be updated with:

- English and Simplified Chinese pitch.
- A clear "What it does" section.
- A "Why local-first" section.
- Windows installation instructions pointing to the latest GitHub Release.
- Screenshot section for Inbox, Search, and Settings, with clearly labeled slots if the final images are generated later in the implementation.
- Current MVP scope.
- Known limitations.
- Roadmap toward v0.3.0+.
- Development commands.

The README should avoid overclaiming integrations that do not exist yet. WeChat, QQ/TIM database reading, universal notification capture, cloud sync, and team collaboration remain out of the first release unless implemented later.

## Data and Persistence

This release does not require backend schema changes.

Frontend persistence uses `localStorage` for:

- language preference
- dismissed help cards

These preferences are local UI state and do not need SQLite in this release.

## Error Handling

The i18n layer should fall back safely:

- Missing message keys return the key in development-like contexts or a readable fallback in production code paths.
- Unsupported language values resolve to `en-US`.
- Invalid saved language values are ignored.

Existing UI-safe backend errors should remain intact. Frontend error banners should display localized framing when the error is created on the frontend, while backend-provided messages can remain as returned until backend error localization is explicitly designed.

## Testing

Add focused tests for:

- language resolution from system and saved preferences
- Settings language switching
- localized navigation labels and primary buttons
- help-card dismissal persistence
- CapturePanel actions still firing after UI component migration
- README-facing changes do not require automated tests

Run before completion:

- `npm run build`
- `npm run test`
- `cargo test --manifest-path src-tauri/Cargo.toml`
- `npm run tauri:build`

## Release Plan

Implementation should happen on `codex/i18n-shadcn-ui-refresh`.

After implementation and verification:

1. Push the branch.
2. Open a pull request against `main`.
3. Let CI run.
4. Merge with squash after review requirements are satisfied.
5. Tag and publish `v0.2.0` with updated Windows assets if the release is ready.

## Acceptance Criteria

- The app defaults to the system language.
- Settings can switch between System, Chinese, and English.
- Language choice persists across reloads.
- Primary app views do not show hard-coded English labels when Chinese is active.
- Contextual help cards exist for major views or their empty states.
- Help cards can be dismissed and remain dismissed.
- Buttons, cards, badges, alerts, inputs, textareas, select controls, and empty states use the new local UI component layer.
- The first window remains fully visible on the current Windows display scaling.
- Capture, clipboard, import, image OCR, search, pending retry, reminders, provider settings, and watched-folder flows still work.
- README communicates the product clearly in both English and Chinese.
- Local and CI verification pass.
