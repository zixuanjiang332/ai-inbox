# AI Inbox i18n and UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build AI Inbox v0.2 UI polish with Simplified Chinese and English app text, shadcn-inspired local UI primitives, contextual help cards, and a clearer bilingual README.

**Architecture:** Keep the current Vite + React + Tauri structure. Add a local i18n provider backed by `localStorage`, add small UI primitives under `src/components/ui/`, then migrate existing views to consume both without changing the Rust data model or SQLite schema.

**Tech Stack:** React 18, TypeScript, Vite, Vitest, Testing Library, Tauri 2, CSS modules through the existing global `src/styles.css`, lucide-react icons.

---

## File Structure

- Create `src/i18n/language.ts`: language preference types, storage key, system-language resolution, and saved preference parsing.
- Create `src/i18n/messages.ts`: flat message dictionaries for `en-US` and `zh-CN`.
- Create `src/i18n/I18nProvider.tsx`: React context, translation helper, preference persistence, and system language listener.
- Create `src/i18n/useI18n.ts`: exported hook with a provider guard.
- Create `src/lib/classNames.ts`: tiny class-name combiner used by UI primitives.
- Create `src/lib/helpCards.ts`: stable help-card ids and localStorage persistence helpers.
- Create `src/components/ui/Button.tsx`: button primitive with variant, size, disabled, and icon support.
- Create `src/components/ui/Card.tsx`: card, card header, card title, card description, card content.
- Create `src/components/ui/Badge.tsx`: status and tag badge primitive.
- Create `src/components/ui/Alert.tsx`: localized status/error/info alert primitive.
- Create `src/components/ui/Tabs.tsx`: accessible segmented tabs for Settings sections.
- Create `src/components/ui/Input.tsx`: text input primitive.
- Create `src/components/ui/Textarea.tsx`: textarea primitive.
- Create `src/components/ui/Select.tsx`: select primitive.
- Create `src/components/ui/EmptyState.tsx`: title, body, and optional action empty-state primitive.
- Create `src/components/ui/HelpCard.tsx`: dismissible contextual help-card primitive.
- Modify `src/main.tsx`: wrap the app with `I18nProvider`.
- Modify `src/App.tsx`: use localized view metadata, localized reminders, and localized import error framing.
- Modify `src/components/Sidebar.tsx`: use stable view ids and localized labels.
- Modify `src/components/CapturePanel.tsx`: localize copy and migrate buttons/textarea/card styles to UI primitives.
- Modify `src/components/InboxView.tsx`: add contextual help and empty-state behavior.
- Modify `src/components/TodayView.tsx`: localize summary stats and empty state.
- Modify `src/components/PendingView.tsx`: localize failed/pending labels, retry buttons, help, and empty state.
- Modify `src/components/SearchView.tsx`: localize search label, placeholder, match count, help, and empty state.
- Modify `src/components/SettingsView.tsx`: add language preference controls, group settings into clearer cards/tabs, remove inline styles.
- Modify `src/components/ItemCard.tsx`: localize untitled title and reminder buttons; migrate tags/status/actions to primitives.
- Modify `src/components/StatusPill.tsx`: localize processing status labels and use `Badge`.
- Modify `src/styles.css`: add design tokens and primitive styles; keep the app responsive at 320px and current Windows desktop scaling.
- Modify `README.md`: bilingual pitch, feature scope, privacy, install, screenshots, limitations, roadmap, development commands.
- Modify tests under `src/__tests__/`: add i18n coverage and update component tests to use localized labels.
- Create `src/test/renderWithI18n.tsx`: test render helper for components that consume i18n.

---

### Task 1: i18n Foundation

**Files:**
- Create: `src/i18n/language.ts`
- Create: `src/i18n/messages.ts`
- Create: `src/i18n/I18nProvider.tsx`
- Create: `src/i18n/useI18n.ts`
- Create: `src/test/renderWithI18n.tsx`
- Create: `src/__tests__/i18n-language.test.ts`
- Modify: `src/main.tsx`

- [ ] **Step 1: Write language resolution tests**

Create `src/__tests__/i18n-language.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  LANGUAGE_STORAGE_KEY,
  getValidLanguagePreference,
  resolveLanguage,
} from "../i18n/language";

describe("language resolution", () => {
  it("exports the stable localStorage key", () => {
    expect(LANGUAGE_STORAGE_KEY).toBe("ai-inbox.language-preference");
  });

  it("uses explicit Chinese preference", () => {
    expect(resolveLanguage("zh-CN", "en-US")).toBe("zh-CN");
  });

  it("uses explicit English preference", () => {
    expect(resolveLanguage("en-US", "zh-CN")).toBe("en-US");
  });

  it("resolves system Chinese languages to zh-CN", () => {
    expect(resolveLanguage("system", "zh-Hans-CN")).toBe("zh-CN");
    expect(resolveLanguage("system", "zh-TW")).toBe("zh-CN");
  });

  it("resolves non-Chinese system languages to en-US", () => {
    expect(resolveLanguage("system", "fr-FR")).toBe("en-US");
    expect(resolveLanguage("system", "")).toBe("en-US");
  });

  it("ignores invalid saved preferences", () => {
    expect(getValidLanguagePreference("zh-CN")).toBe("zh-CN");
    expect(getValidLanguagePreference("en-US")).toBe("en-US");
    expect(getValidLanguagePreference("system")).toBe("system");
    expect(getValidLanguagePreference("ja-JP")).toBeNull();
    expect(getValidLanguagePreference(null)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the failing language tests**

Run:

```bash
npm run test -- src/__tests__/i18n-language.test.ts
```

Expected: fail because `src/i18n/language.ts` does not exist.

- [ ] **Step 3: Implement the i18n core**

Create `src/i18n/language.ts`:

```ts
export const LANGUAGE_STORAGE_KEY = "ai-inbox.language-preference";

export const supportedLanguages = ["zh-CN", "en-US"] as const;
export const languagePreferences = ["system", ...supportedLanguages] as const;

export type SupportedLanguage = (typeof supportedLanguages)[number];
export type LanguagePreference = (typeof languagePreferences)[number];

export function getValidLanguagePreference(value: unknown): LanguagePreference | null {
  return typeof value === "string" &&
    (languagePreferences as readonly string[]).includes(value)
    ? (value as LanguagePreference)
    : null;
}

export function resolveLanguage(
  preference: LanguagePreference,
  systemLanguage: string | undefined,
): SupportedLanguage {
  if (preference === "zh-CN" || preference === "en-US") {
    return preference;
  }

  return systemLanguage?.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}
```

Create `src/i18n/messages.ts` with this flat structure. Keep every key present in both languages:

```ts
import type { SupportedLanguage } from "./language";

export const messages = {
  "en-US": {
    "app.view.inbox": "Inbox",
    "app.view.today": "Today",
    "app.view.pending": "Pending",
    "app.view.search": "Search",
    "app.view.settings": "Settings",
    "app.subtitle.inbox": "Capture screenshots, clipboard text, files, images, and reminders.",
    "app.subtitle.today": "Open todos, scheduled reminders, and high-importance cards.",
    "app.subtitle.pending": "Items waiting for OCR, extraction, or AI processing.",
    "app.subtitle.search": "Search titles, summaries, tags, todos, reminders, and captured text.",
    "app.subtitle.settings": "Language, AI provider, privacy, and local processing controls.",
    "brand.tagline": "Local-first Windows inbox",
    "capture.title": "Capture text",
    "capture.description": "Paste chat messages, webpage text, reminders, or notes. AI Inbox keeps the original capture and prepares a searchable card.",
    "capture.placeholder": "Paste chat messages, webpage text, reminders, or notes",
    "capture.importFiles": "Import files",
    "capture.importImageOcr": "Import image OCR",
    "capture.saveClipboard": "Save clipboard",
    "capture.saveText": "Save text",
    "capture.clipboardSource": "Clipboard",
    "capture.manualSource": "Manual",
    "capture.imageOcrSource": "Image OCR",
    "capture.errorClipboard": "Could not read clipboard.",
    "capture.errorImageOcr": "Could not read image text.",
    "capture.errorImportFailed": "{{count}} files failed to import.",
    "capture.errorImportFailedOne": "1 file failed to import.",
    "status.processed": "Processed",
    "status.pending": "Pending",
    "status.processing": "Processing",
    "status.failed": "Failed",
    "item.untitled": "Untitled capture",
    "item.reminder.thirtyMinutes": "Remind in 30 minutes",
    "item.reminder.tonight": "Tonight",
    "item.reminder.tomorrowMorning": "Tomorrow morning",
    "today.summaryLabel": "Today summary",
    "today.openTodos": "Open todos",
    "today.scheduledReminders": "Scheduled reminders",
    "today.highImportance": "High-importance items",
    "today.emptyTitle": "No focus items",
    "today.emptyBody": "Open todos, scheduled reminders, and high-importance items appear here.",
    "pending.emptyTitle": "No pending items",
    "pending.emptyBody": "Items waiting for processing or retry appear here.",
    "pending.retryProcessing": "Retry processing",
    "pending.processItem": "Process item",
    "pending.processing": "Processing...",
    "pending.failed": "Processing failed",
    "pending.awaiting": "Awaiting processing",
    "pending.savedLocally": "Raw capture is saved locally.",
    "search.label": "Search inbox",
    "search.placeholder": "Title, summary, tags, todos",
    "search.matches": "{{count}} matches",
    "search.emptyTitle": "No matches",
    "search.emptyBody": "Try another title, summary, source, tag, todo, or reminder.",
    "settings.language.title": "Language",
    "settings.language.description": "Follow your system language or choose one language for the app.",
    "settings.language.current": "Current language",
    "settings.language.system": "System",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.aiMode.title": "AI mode",
    "settings.aiMode.basic": "Basic",
    "settings.aiMode.openai": "OpenAI-compatible API",
    "settings.aiMode.ollama": "Ollama local endpoint",
    "settings.provider.title": "Provider",
    "settings.provider.configured": "Configured",
    "settings.provider.localOnly": "Local only",
    "settings.provider.baseUrl": "Base URL",
    "settings.provider.baseUrlPlaceholder": "https://api.example.com/v1 or http://localhost:11434/v1",
    "settings.provider.model": "Model",
    "settings.provider.modelPlaceholder": "gpt-4o-mini, deepseek-chat, qwen-plus, llama3.1",
    "settings.provider.apiKey": "API key",
    "settings.provider.apiKeyPlaceholder": "Stored by the desktop app",
    "settings.privacy.title": "Privacy",
    "settings.privacy.captureHandling": "Capture handling",
    "settings.privacy.localOnly": "Local-only mode",
    "settings.privacy.sendToProvider": "Send captured text to provider",
    "settings.privacy.keepOriginal": "Keep original captures on this device",
    "settings.watch.title": "Watched folders",
    "settings.watch.none": "None",
    "settings.watch.count": "{{count}} added",
    "settings.watch.folderPath": "Folder path",
    "settings.watch.folderPathPlaceholder": "C:\\\\Users\\\\PC\\\\Inbox",
    "settings.watch.checking": "Checking",
    "settings.watch.addFolder": "Add folder",
    "settings.watch.scanning": "Scanning",
    "settings.watch.scanNow": "Scan folder now",
    "settings.watch.checkingFolder": "Checking folder",
    "settings.watch.folderAdded": "Folder added",
    "settings.watch.scanningFolder": "Scanning folder",
    "settings.watch.imported": "Imported {{count}} items",
    "settings.watch.importedOne": "Imported 1 item",
    "settings.watch.importedWithFailures": "Imported {{count}} items, {{failed}} failed",
    "help.dismiss": "Dismiss",
    "help.inbox.title": "Start by capturing anything useful",
    "help.inbox.body": "Paste text, save clipboard content, import files, or run OCR on an image. The original content stays available while AI Inbox prepares a card.",
    "help.inbox.action1": "Paste text",
    "help.inbox.action2": "Import files",
    "help.inbox.action3": "OCR image",
    "help.today.title": "Focus on what needs attention",
    "help.today.body": "Today collects open todos, scheduled reminders, and high-importance captures so you can clear the next actions first.",
    "help.today.action1": "Review todos",
    "help.today.action2": "Preview reminders",
    "help.pending.title": "Processing is recoverable",
    "help.pending.body": "Pending and failed items keep their raw capture locally. Retry after OCR, extraction, or provider settings are ready.",
    "help.pending.action1": "Retry failed items",
    "help.pending.action2": "Keep original text",
    "help.search.title": "Search across every captured field",
    "help.search.body": "Search covers titles, summaries, tags, todos, reminders, source labels, file paths, and extracted text.",
    "help.search.action1": "Search tags",
    "help.search.action2": "Search reminders",
    "help.settings.title": "Local-first by default",
    "help.settings.body": "AI Inbox can stay local. Provider calls remain off until you configure a compatible API and allow captured text to be sent.",
    "help.settings.action1": "Choose language",
    "help.settings.action2": "Review privacy",
  },
  "zh-CN": {
    "app.view.inbox": "收集箱",
    "app.view.today": "今日",
    "app.view.pending": "待处理",
    "app.view.search": "搜索",
    "app.view.settings": "设置",
    "app.subtitle.inbox": "收集截图、剪贴板文本、文件、图片和提醒。",
    "app.subtitle.today": "查看待办、定时提醒和高优先级卡片。",
    "app.subtitle.pending": "等待 OCR、提取或 AI 处理的内容会显示在这里。",
    "app.subtitle.search": "搜索标题、摘要、标签、待办、提醒和原始文本。",
    "app.subtitle.settings": "管理语言、AI 服务、隐私和本地处理方式。",
    "brand.tagline": "本地优先的 Windows 收集箱",
    "capture.title": "收集文本",
    "capture.description": "粘贴聊天记录、网页文本、提醒或笔记。AI Inbox 会保留原文，并整理成可搜索卡片。",
    "capture.placeholder": "粘贴聊天记录、网页文本、提醒或笔记",
    "capture.importFiles": "导入文件",
    "capture.importImageOcr": "图片 OCR",
    "capture.saveClipboard": "保存剪贴板",
    "capture.saveText": "保存文本",
    "capture.clipboardSource": "剪贴板",
    "capture.manualSource": "手动输入",
    "capture.imageOcrSource": "图片 OCR",
    "capture.errorClipboard": "无法读取剪贴板。",
    "capture.errorImageOcr": "无法读取图片文字。",
    "capture.errorImportFailed": "{{count}} 个文件导入失败。",
    "capture.errorImportFailedOne": "1 个文件导入失败。",
    "status.processed": "已处理",
    "status.pending": "待处理",
    "status.processing": "处理中",
    "status.failed": "失败",
    "item.untitled": "未命名收集",
    "item.reminder.thirtyMinutes": "30 分钟后提醒",
    "item.reminder.tonight": "今晚提醒",
    "item.reminder.tomorrowMorning": "明早提醒",
    "today.summaryLabel": "今日摘要",
    "today.openTodos": "未完成待办",
    "today.scheduledReminders": "已安排提醒",
    "today.highImportance": "高优先级内容",
    "today.emptyTitle": "暂无今日重点",
    "today.emptyBody": "有未完成待办、已安排提醒或高优先级内容时，会显示在这里。",
    "pending.emptyTitle": "没有待处理内容",
    "pending.emptyBody": "等待处理或需要重试的内容会显示在这里。",
    "pending.retryProcessing": "重试处理",
    "pending.processItem": "处理内容",
    "pending.processing": "处理中...",
    "pending.failed": "处理失败",
    "pending.awaiting": "等待处理",
    "pending.savedLocally": "原始内容已保存在本机。",
    "search.label": "搜索收集箱",
    "search.placeholder": "标题、摘要、标签、待办",
    "search.matches": "{{count}} 条结果",
    "search.emptyTitle": "没有结果",
    "search.emptyBody": "可以换一个标题、摘要、来源、标签、待办或提醒关键词。",
    "settings.language.title": "语言",
    "settings.language.description": "跟随系统语言，也可以固定使用中文或英文。",
    "settings.language.current": "当前语言",
    "settings.language.system": "跟随系统",
    "settings.language.zh": "中文",
    "settings.language.en": "English",
    "settings.aiMode.title": "AI 模式",
    "settings.aiMode.basic": "基础模式",
    "settings.aiMode.openai": "OpenAI 兼容接口",
    "settings.aiMode.ollama": "Ollama 本地接口",
    "settings.provider.title": "服务商",
    "settings.provider.configured": "已配置",
    "settings.provider.localOnly": "仅本地",
    "settings.provider.baseUrl": "Base URL",
    "settings.provider.baseUrlPlaceholder": "https://api.example.com/v1 或 http://localhost:11434/v1",
    "settings.provider.model": "模型",
    "settings.provider.modelPlaceholder": "gpt-4o-mini, deepseek-chat, qwen-plus, llama3.1",
    "settings.provider.apiKey": "API key",
    "settings.provider.apiKeyPlaceholder": "由桌面应用保存",
    "settings.privacy.title": "隐私",
    "settings.privacy.captureHandling": "收集内容处理",
    "settings.privacy.localOnly": "仅本地模式",
    "settings.privacy.sendToProvider": "将收集文本发送给服务商",
    "settings.privacy.keepOriginal": "在本机保留原始内容",
    "settings.watch.title": "监听文件夹",
    "settings.watch.none": "无",
    "settings.watch.count": "已添加 {{count}} 个",
    "settings.watch.folderPath": "文件夹路径",
    "settings.watch.folderPathPlaceholder": "C:\\\\Users\\\\PC\\\\Inbox",
    "settings.watch.checking": "检查中",
    "settings.watch.addFolder": "添加文件夹",
    "settings.watch.scanning": "扫描中",
    "settings.watch.scanNow": "立即扫描",
    "settings.watch.checkingFolder": "正在检查文件夹",
    "settings.watch.folderAdded": "文件夹已添加",
    "settings.watch.scanningFolder": "正在扫描文件夹",
    "settings.watch.imported": "已导入 {{count}} 个项目",
    "settings.watch.importedOne": "已导入 1 个项目",
    "settings.watch.importedWithFailures": "已导入 {{count}} 个项目，{{failed}} 个失败",
    "help.dismiss": "关闭",
    "help.inbox.title": "先把有用信息收进来",
    "help.inbox.body": "你可以粘贴文本、保存剪贴板、导入文件，或对图片做 OCR。原始内容会保留在本机，同时整理成卡片。",
    "help.inbox.action1": "粘贴文本",
    "help.inbox.action2": "导入文件",
    "help.inbox.action3": "识别图片",
    "help.today.title": "聚焦今天要处理的内容",
    "help.today.body": "今日页会汇总未完成待办、已安排提醒和高优先级收集，让你先处理下一步行动。",
    "help.today.action1": "查看待办",
    "help.today.action2": "预览提醒",
    "help.pending.title": "处理失败也可以恢复",
    "help.pending.body": "待处理和失败项目都会保留原始内容。OCR、提取或服务商配置准备好之后，可以重新处理。",
    "help.pending.action1": "重试失败项目",
    "help.pending.action2": "保留原文",
    "help.search.title": "搜索所有收集字段",
    "help.search.body": "搜索会覆盖标题、摘要、标签、待办、提醒、来源、文件路径和提取文本。",
    "help.search.action1": "搜索标签",
    "help.search.action2": "搜索提醒",
    "help.settings.title": "默认本地优先",
    "help.settings.body": "AI Inbox 可以完全本地使用。只有当你配置兼容接口并允许发送文本时，才会调用外部服务。",
    "help.settings.action1": "选择语言",
    "help.settings.action2": "检查隐私",
  },
} as const satisfies Record<SupportedLanguage, Record<string, string>>;

export type MessageKey = keyof (typeof messages)["en-US"];
```

Create `src/i18n/I18nProvider.tsx`:

```tsx
import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  LANGUAGE_STORAGE_KEY,
  type LanguagePreference,
  type SupportedLanguage,
  getValidLanguagePreference,
  resolveLanguage,
} from "./language";
import { messages, type MessageKey } from "./messages";

export interface I18nContextValue {
  language: SupportedLanguage;
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredPreference(): LanguagePreference {
  if (typeof window === "undefined") {
    return "system";
  }
  return getValidLanguagePreference(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)) ?? "system";
}

function readSystemLanguage(): string {
  return typeof navigator === "undefined" ? "en-US" : navigator.language;
}

function interpolate(message: string, values: Record<string, string | number> = {}) {
  return Object.entries(values).reduce(
    (current, [key, value]) => current.replaceAll(`{{${key}}}`, String(value)),
    message,
  );
}

interface I18nProviderProps {
  children: ReactNode;
  initialPreference?: LanguagePreference;
  initialSystemLanguage?: string;
}

export function I18nProvider({
  children,
  initialPreference,
  initialSystemLanguage,
}: I18nProviderProps) {
  const [preference, setPreferenceState] = useState<LanguagePreference>(
    initialPreference ?? readStoredPreference,
  );
  const [systemLanguage, setSystemLanguage] = useState(initialSystemLanguage ?? readSystemLanguage);
  const language = resolveLanguage(preference, systemLanguage);

  useEffect(() => {
    function handleLanguageChange() {
      setSystemLanguage(readSystemLanguage());
    }

    window.addEventListener("languagechange", handleLanguageChange);
    return () => window.removeEventListener("languagechange", handleLanguageChange);
  }, []);

  const setPreference = useCallback((nextPreference: LanguagePreference) => {
    setPreferenceState(nextPreference);
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextPreference);
  }, []);

  const t = useCallback(
    (key: MessageKey, values?: Record<string, string | number>) => {
      const message = messages[language][key] ?? messages["en-US"][key] ?? key;
      return interpolate(message, values);
    },
    [language],
  );

  const value = useMemo(
    () => ({ language, preference, setPreference, t }),
    [language, preference, setPreference, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
```

Create `src/i18n/useI18n.ts`:

```ts
import { useContext } from "react";
import { I18nContext } from "./I18nProvider";

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return value;
}
```

Create `src/test/renderWithI18n.tsx`:

```tsx
import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";
import { I18nProvider } from "../i18n/I18nProvider";
import type { LanguagePreference } from "../i18n/language";

interface RenderWithI18nOptions extends Omit<RenderOptions, "wrapper"> {
  languagePreference?: LanguagePreference;
  systemLanguage?: string;
}

export function renderWithI18n(
  ui: ReactElement,
  {
    languagePreference = "en-US",
    systemLanguage = "en-US",
    ...renderOptions
  }: RenderWithI18nOptions = {},
) {
  return render(ui, {
    wrapper({ children }) {
      return (
        <I18nProvider
          initialPreference={languagePreference}
          initialSystemLanguage={systemLanguage}
        >
          {children}
        </I18nProvider>
      );
    },
    ...renderOptions,
  });
}
```

Modify `src/main.tsx`:

```tsx
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { I18nProvider } from "./i18n/I18nProvider";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>,
);
```

- [ ] **Step 4: Run i18n tests**

Run:

```bash
npm run test -- src/__tests__/i18n-language.test.ts
```

Expected: pass.

- [ ] **Step 5: Commit i18n foundation**

Run:

```bash
git add src/i18n src/test/renderWithI18n.tsx src/__tests__/i18n-language.test.ts src/main.tsx
git commit -m "feat: add local i18n foundation"
```

---

### Task 2: Local UI Primitives and Help-Card Persistence

**Files:**
- Create: `src/lib/classNames.ts`
- Create: `src/lib/helpCards.ts`
- Create: `src/components/ui/Button.tsx`
- Create: `src/components/ui/Card.tsx`
- Create: `src/components/ui/Badge.tsx`
- Create: `src/components/ui/Alert.tsx`
- Create: `src/components/ui/Tabs.tsx`
- Create: `src/components/ui/Input.tsx`
- Create: `src/components/ui/Textarea.tsx`
- Create: `src/components/ui/Select.tsx`
- Create: `src/components/ui/EmptyState.tsx`
- Create: `src/components/ui/HelpCard.tsx`
- Create: `src/components/ui/index.ts`
- Create: `src/__tests__/ui-help-card.test.tsx`
- Modify: `src/styles.css`

- [ ] **Step 1: Write help-card persistence tests**

Create `src/__tests__/ui-help-card.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { HelpCard } from "../components/ui";
import { HELP_CARD_STORAGE_KEY } from "../lib/helpCards";
import { renderWithI18n } from "../test/renderWithI18n";

describe("HelpCard", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders title, body, and action chips", () => {
    renderWithI18n(
      <HelpCard
        id="inbox-capture"
        title="Start by capturing anything useful"
        body="Paste text, save clipboard content, import files, or run OCR on an image."
        actions={["Paste text", "Import files"]}
      />,
    );

    expect(screen.getByText("Start by capturing anything useful")).toBeInTheDocument();
    expect(screen.getByText("Paste text")).toBeInTheDocument();
    expect(screen.getByText("Import files")).toBeInTheDocument();
  });

  it("persists dismissal by stable card id", async () => {
    const { rerender } = renderWithI18n(
      <HelpCard
        id="inbox-capture"
        title="Start"
        body="Body"
        actions={["Action"]}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(window.localStorage.getItem(HELP_CARD_STORAGE_KEY)).toBe(
      JSON.stringify(["inbox-capture"]),
    );

    rerender(
      <HelpCard
        id="inbox-capture"
        title="Start"
        body="Body"
        actions={["Action"]}
      />,
    );

    expect(screen.queryByText("Start")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the failing help-card test**

Run:

```bash
npm run test -- src/__tests__/ui-help-card.test.tsx
```

Expected: fail because UI primitives and `HELP_CARD_STORAGE_KEY` do not exist.

- [ ] **Step 3: Implement primitives and persistence helpers**

Create `src/lib/classNames.ts`:

```ts
export function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}
```

Create `src/lib/helpCards.ts`:

```ts
export const HELP_CARD_STORAGE_KEY = "ai-inbox.dismissed-help-cards";

export type HelpCardId =
  | "inbox-capture"
  | "today-focus"
  | "pending-processing"
  | "search-scope"
  | "settings-privacy";

function readDismissedIds(): HelpCardId[] {
  try {
    const raw = window.localStorage.getItem(HELP_CARD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is HelpCardId => typeof value === "string") : [];
  } catch {
    return [];
  }
}

export function isHelpCardDismissed(id: HelpCardId) {
  return readDismissedIds().includes(id);
}

export function dismissHelpCard(id: HelpCardId) {
  const ids = readDismissedIds();
  const nextIds = ids.includes(id) ? ids : [...ids, id];
  window.localStorage.setItem(HELP_CARD_STORAGE_KEY, JSON.stringify(nextIds));
}
```

Create each UI primitive with these public exports:

```tsx
// src/components/ui/Button.tsx
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../lib/classNames";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type ButtonSize = "sm" | "md" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", icon, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cx("ui-button", `ui-button-${variant}`, `ui-button-${size}`, className)}
      {...props}
    >
      {icon ? <span className="ui-button-icon">{icon}</span> : null}
      {children ? <span>{children}</span> : null}
    </button>
  ),
);

Button.displayName = "Button";
```

```tsx
// src/components/ui/Card.tsx
import { type HTMLAttributes, type ReactNode } from "react";
import { cx } from "../../lib/classNames";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ui-card", className)} {...props} />;
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ui-card-header", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cx("ui-card-title", className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ui-card-description", className)} {...props} />;
}

export function CardContent({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={cx("ui-card-content", className)} {...props}>
      {children}
    </div>
  );
}
```

```tsx
// src/components/ui/Badge.tsx
import { type HTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

type BadgeVariant = "default" | "success" | "warning" | "destructive" | "muted";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return <span className={cx("ui-badge", `ui-badge-${variant}`, className)} {...props} />;
}
```

```tsx
// src/components/ui/Alert.tsx
import { type HTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

type AlertVariant = "info" | "success" | "warning" | "error";

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: AlertVariant;
}

export function Alert({ className, variant = "info", ...props }: AlertProps) {
  return (
    <div
      className={cx("ui-alert", `ui-alert-${variant}`, className)}
      role={variant === "error" ? "alert" : "status"}
      {...props}
    />
  );
}
```

```tsx
// src/components/ui/Input.tsx
import { forwardRef, type InputHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cx("ui-input", className)} {...props} />
  ),
);

Input.displayName = "Input";
```

```tsx
// src/components/ui/Textarea.tsx
import { forwardRef, type TextareaHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cx("ui-textarea", className)} {...props} />
  ),
);

Textarea.displayName = "Textarea";
```

```tsx
// src/components/ui/Select.tsx
import { forwardRef, type SelectHTMLAttributes } from "react";
import { cx } from "../../lib/classNames";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cx("ui-select", className)} {...props} />
  ),
);

Select.displayName = "Select";
```

```tsx
// src/components/ui/Tabs.tsx
import { type ReactNode } from "react";
import { cx } from "../../lib/classNames";

interface TabOption<TValue extends string> {
  label: string;
  value: TValue;
}

interface TabsProps<TValue extends string> {
  label: string;
  options: Array<TabOption<TValue>>;
  value: TValue;
  onChange: (value: TValue) => void;
}

export function Tabs<TValue extends string>({ label, options, value, onChange }: TabsProps<TValue>) {
  return (
    <div className="ui-tabs" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label className={cx("ui-tab", value === option.value && "active")} key={option.value}>
          <input
            type="radio"
            name={label}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
```

```tsx
// src/components/ui/EmptyState.tsx
import { type ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  body: string;
  action?: ReactNode;
}

export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <div className="ui-empty-state">
      <h2>{title}</h2>
      <p>{body}</p>
      {action ? <div className="ui-empty-state-action">{action}</div> : null}
    </div>
  );
}
```

```tsx
// src/components/ui/HelpCard.tsx
import { useState } from "react";
import { X } from "lucide-react";
import { type HelpCardId, dismissHelpCard, isHelpCardDismissed } from "../../lib/helpCards";
import { useI18n } from "../../i18n/useI18n";
import { Button } from "./Button";

interface HelpCardProps {
  id: HelpCardId;
  title: string;
  body: string;
  actions: string[];
}

export function HelpCard({ id, title, body, actions }: HelpCardProps) {
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(() => isHelpCardDismissed(id));

  if (dismissed) {
    return null;
  }

  return (
    <section className="ui-help-card" aria-label={title}>
      <div className="ui-help-card-copy">
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="ui-help-card-actions">
          {actions.map((action) => (
            <span className="ui-help-chip" key={action}>
              {action}
            </span>
          ))}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("help.dismiss")}
        icon={<X aria-hidden="true" focusable="false" size={16} />}
        onClick={() => {
          dismissHelpCard(id);
          setDismissed(true);
        }}
      />
    </section>
  );
}
```

```ts
// src/components/ui/index.ts
export * from "./Alert";
export * from "./Badge";
export * from "./Button";
export * from "./Card";
export * from "./EmptyState";
export * from "./HelpCard";
export * from "./Input";
export * from "./Select";
export * from "./Tabs";
export * from "./Textarea";
```

Append primitive styles to `src/styles.css` in the same task. Use CSS variables on `:root` for `--background`, `--surface`, `--border`, `--foreground`, `--muted`, `--primary`, `--primary-foreground`, `--success`, `--warning`, `--destructive`, and apply them to `.ui-button`, `.ui-card`, `.ui-badge`, `.ui-alert`, `.ui-input`, `.ui-textarea`, `.ui-select`, `.ui-tabs`, `.ui-empty-state`, and `.ui-help-card`.

- [ ] **Step 4: Run help-card tests**

Run:

```bash
npm run test -- src/__tests__/ui-help-card.test.tsx
```

Expected: pass.

- [ ] **Step 5: Commit UI primitives**

Run:

```bash
git add src/lib/classNames.ts src/lib/helpCards.ts src/components/ui src/styles.css src/__tests__/ui-help-card.test.tsx
git commit -m "feat: add local UI primitives"
```

---

### Task 3: App Shell, Sidebar, and Status Localization

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Sidebar.tsx`
- Modify: `src/components/StatusPill.tsx`
- Modify: `src/__tests__/app-hydrated.test.tsx`
- Create: `src/__tests__/app-i18n.test.tsx`

- [ ] **Step 1: Write app localization tests**

Create `src/__tests__/app-i18n.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { listHydratedItems } from "../lib/api";
import { renderWithI18n } from "../test/renderWithI18n";

vi.mock("../lib/api", () => ({
  createFileItem: vi.fn(),
  createTextItem: vi.fn(),
  ingestFolderOnce: vi.fn(),
  listHydratedItems: vi.fn(),
  previewNotification: vi.fn(),
  processHydratedItem: vi.fn(),
  validateWatchFolder: vi.fn(),
}));

describe("App i18n", () => {
  it("renders Chinese navigation from a Chinese system language", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);

    renderWithI18n(<App />, {
      languagePreference: "system",
      systemLanguage: "zh-CN",
    });

    expect(await screen.findByRole("button", { name: "收集箱" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "今日" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "收集箱" })).toBeInTheDocument();
  });

  it("renders English navigation when English is selected", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);

    renderWithI18n(<App />, {
      languagePreference: "en-US",
      systemLanguage: "zh-CN",
    });

    expect(await screen.findByRole("button", { name: "Inbox" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
  });

  it("keeps view switching stable while labels are localized", async () => {
    vi.mocked(listHydratedItems).mockResolvedValue([]);

    renderWithI18n(<App />, {
      languagePreference: "zh-CN",
      systemLanguage: "en-US",
    });

    await userEvent.click(await screen.findByRole("button", { name: "搜索" }));

    expect(screen.getByRole("heading", { name: "搜索" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the failing app localization tests**

Run:

```bash
npm run test -- src/__tests__/app-i18n.test.tsx
```

Expected: fail because `App`, `Sidebar`, and `StatusPill` still use hard-coded English strings.

- [ ] **Step 3: Localize app shell and status labels**

In `src/App.tsx`, replace string view state with stable ids:

```ts
type ViewId = "inbox" | "today" | "pending" | "search" | "settings";

const viewOrder: ViewId[] = ["inbox", "today", "pending", "search", "settings"];
```

Use `useI18n()` in `App`, derive `activeViewLabel` and `activeSubtitle` with message keys, and pass `views={viewOrder}` to `Sidebar`. Replace `reminderPresetLabels` with a function that uses `t("item.reminder.thirtyMinutes")`, `t("item.reminder.tonight")`, and `t("item.reminder.tomorrowMorning")`. Replace import failure errors with `t("capture.errorImportFailedOne")` for one failure and `t("capture.errorImportFailed", { count: failedCount })` for multiple failures.

In `src/components/Sidebar.tsx`, update props:

```ts
import { useI18n } from "../i18n/useI18n";

type ViewId = "inbox" | "today" | "pending" | "search" | "settings";

interface SidebarProps {
  activeView: ViewId;
  views: ViewId[];
  onChangeView: (view: ViewId) => void;
}

const viewLabelKeys: Record<ViewId, Parameters<ReturnType<typeof useI18n>["t"]>[0]> = {
  inbox: "app.view.inbox",
  today: "app.view.today",
  pending: "app.view.pending",
  search: "app.view.search",
  settings: "app.view.settings",
};
```

Render localized labels with `t(viewLabelKeys[view])` and keep `aria-current="page"` based on the stable id.

In `src/components/StatusPill.tsx`, replace direct status rendering with:

```tsx
import type { ProcessingStatus } from "../lib/types";
import { useI18n } from "../i18n/useI18n";
import { Badge } from "./ui";

interface StatusPillProps {
  status: ProcessingStatus;
}

const statusLabelKeys: Record<ProcessingStatus, Parameters<ReturnType<typeof useI18n>["t"]>[0]> = {
  processed: "status.processed",
  pending: "status.pending",
  processing: "status.processing",
  failed: "status.failed",
};

const statusVariants: Record<ProcessingStatus, "success" | "warning" | "destructive"> = {
  processed: "success",
  pending: "warning",
  processing: "warning",
  failed: "destructive",
};

export default function StatusPill({ status }: StatusPillProps) {
  const { t } = useI18n();
  return <Badge className={`status-${status}`} variant={statusVariants[status]}>{t(statusLabelKeys[status])}</Badge>;
}
```

Update existing app tests that render `App` to use `renderWithI18n(<App />)` and English labels. In `src/__tests__/app-hydrated.test.tsx`, click `Pending` and `Today` under English preference.

- [ ] **Step 4: Run shell localization tests**

Run:

```bash
npm run test -- src/__tests__/app-i18n.test.tsx src/__tests__/app-hydrated.test.tsx
```

Expected: pass.

- [ ] **Step 5: Commit shell localization**

Run:

```bash
git add src/App.tsx src/components/Sidebar.tsx src/components/StatusPill.tsx src/__tests__/app-i18n.test.tsx src/__tests__/app-hydrated.test.tsx
git commit -m "feat: localize app shell"
```

---

### Task 4: Capture Panel and Inbox Guidance

**Files:**
- Modify: `src/components/CapturePanel.tsx`
- Modify: `src/components/InboxView.tsx`
- Modify: `src/components/ItemCard.tsx`
- Modify: `src/__tests__/capture-panel.test.tsx`
- Modify: `src/__tests__/item-card.test.tsx`

- [ ] **Step 1: Update capture tests for i18n and UI migration**

Modify `src/__tests__/capture-panel.test.tsx` imports:

```ts
import { renderWithI18n } from "../test/renderWithI18n";
```

Replace every `render(<CapturePanel ... />)` call with `renderWithI18n(<CapturePanel ... />)`. Keep English labels in the existing assertions. Add one Chinese label test:

```tsx
it("renders Chinese capture actions", () => {
  renderWithI18n(<CapturePanel onCaptureText={vi.fn()} busy={false} />, {
    languagePreference: "zh-CN",
  });

  expect(screen.getByLabelText("收集文本")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "保存文本" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "保存剪贴板" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run the failing capture tests**

Run:

```bash
npm run test -- src/__tests__/capture-panel.test.tsx
```

Expected: fail because `CapturePanel` is not wrapped in i18n and still renders hard-coded English copy.

- [ ] **Step 3: Localize CapturePanel and InboxView**

In `src/components/CapturePanel.tsx`, import:

```tsx
import { Clipboard, FileUp, Image, Save } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Textarea } from "./ui";
```

Use `const { t } = useI18n();`. Replace labels, placeholders, error strings, and source labels with these keys:

```ts
t("capture.title")
t("capture.description")
t("capture.placeholder")
t("capture.importFiles")
t("capture.importImageOcr")
t("capture.saveClipboard")
t("capture.saveText")
t("capture.clipboardSource")
t("capture.imageOcrSource")
t("capture.errorClipboard")
t("capture.errorImageOcr")
```

Render the form as a card:

```tsx
<Card as="form" className="capture-panel" onDragOver={handleDragOver} onDrop={handleDrop} onSubmit={handleSubmit}>
  <CardHeader>
    <CardTitle>{t("capture.title")}</CardTitle>
    <CardDescription>{t("capture.description")}</CardDescription>
  </CardHeader>
  <CardContent>
    <label htmlFor="capture-text" className="field-label">{t("capture.title")}</label>
    <Textarea
      id="capture-text"
      value={text}
      onChange={(event) => setText(event.target.value)}
      placeholder={t("capture.placeholder")}
      rows={4}
    />
    <div className="capture-actions">
      <Button type="button" variant="outline" disabled={busy || !onImportFiles} icon={<FileUp aria-hidden="true" size={16} />} onClick={handleFilePicker}>{t("capture.importFiles")}</Button>
      <Button type="button" variant="outline" disabled={busy || ocrBusy || !onCaptureOcrText} icon={<Image aria-hidden="true" size={16} />} onClick={handleImagePicker}>{t("capture.importImageOcr")}</Button>
      <Button type="button" variant="secondary" disabled={busy} icon={<Clipboard aria-hidden="true" size={16} />} onClick={handleClipboard}>{t("capture.saveClipboard")}</Button>
      <Button type="submit" disabled={busy || text.trim().length === 0} icon={<Save aria-hidden="true" size={16} />}>{t("capture.saveText")}</Button>
    </div>
  </CardContent>
</Card>
```

If `Card` does not support `as="form"` after Task 2, use a `<form className="capture-form">` wrapper and place `Card` inside it. Keep the drag/drop handlers on the `<form>`.

In `src/components/InboxView.tsx`, import `HelpCard` and `useI18n`, then render:

```tsx
<HelpCard
  id="inbox-capture"
  title={t("help.inbox.title")}
  body={t("help.inbox.body")}
  actions={[t("help.inbox.action1"), t("help.inbox.action2"), t("help.inbox.action3")]}
/>
```

Keep the capture panel above the item list and keep all existing callbacks unchanged.

In `src/components/ItemCard.tsx`, import `useI18n`, `Button`, and `Badge`. Replace `"Untitled capture"` and reminder preset labels with i18n keys. Render reminder buttons with `Button variant="outline" size="sm"`.

- [ ] **Step 4: Run capture and item tests**

Run:

```bash
npm run test -- src/__tests__/capture-panel.test.tsx src/__tests__/item-card.test.tsx
```

Expected: pass.

- [ ] **Step 5: Commit capture migration**

Run:

```bash
git add src/components/CapturePanel.tsx src/components/InboxView.tsx src/components/ItemCard.tsx src/__tests__/capture-panel.test.tsx src/__tests__/item-card.test.tsx
git commit -m "feat: localize inbox capture flow"
```

---

### Task 5: Today, Pending, and Search Views

**Files:**
- Modify: `src/components/TodayView.tsx`
- Modify: `src/components/PendingView.tsx`
- Modify: `src/components/SearchView.tsx`
- Modify: `src/__tests__/app-reminder.test.tsx`
- Modify: `src/__tests__/app-retry.test.ts`
- Modify: `src/__tests__/search-view.test.tsx`

- [ ] **Step 1: Add localized view tests**

Modify `src/__tests__/search-view.test.tsx` to use `renderWithI18n`. Add:

```tsx
it("renders Chinese search help and empty state", () => {
  renderWithI18n(<SearchView items={[]} />, { languagePreference: "zh-CN" });

  expect(screen.getByLabelText("搜索收集箱")).toBeInTheDocument();
  expect(screen.getByText("搜索所有收集字段")).toBeInTheDocument();
  expect(screen.getByText("没有结果")).toBeInTheDocument();
});
```

Modify `src/__tests__/app-retry.test.ts` or convert it to `.tsx` if it renders React components. When testing pending UI labels, assert English labels through `renderWithI18n`:

```tsx
expect(screen.getByText("Processing failed")).toBeInTheDocument();
expect(screen.getByRole("button", { name: "Retry processing" })).toBeInTheDocument();
```

- [ ] **Step 2: Run failing view tests**

Run:

```bash
npm run test -- src/__tests__/search-view.test.tsx src/__tests__/app-reminder.test.tsx src/__tests__/app-retry.test.ts
```

Expected: fail where views still render hard-coded English or tests do not wrap i18n.

- [ ] **Step 3: Localize and polish these views**

In `src/components/TodayView.tsx`, import `useI18n`, `HelpCard`, `EmptyState`, and `Card`. Replace summary labels with:

```tsx
<section className="summary-band" aria-label={t("today.summaryLabel")}>
  <div className="summary-stat"><strong>{openTodos.length}</strong><span>{t("today.openTodos")}</span></div>
  <div className="summary-stat"><strong>{scheduledReminders.length}</strong><span>{t("today.scheduledReminders")}</span></div>
  <div className="summary-stat"><strong>{highImportanceItems.length}</strong><span>{t("today.highImportance")}</span></div>
</section>
```

Add the `today-focus` help card above the summary band. Replace the empty state with:

```tsx
<EmptyState title={t("today.emptyTitle")} body={t("today.emptyBody")} />
```

In `src/components/PendingView.tsx`, import `useI18n`, `Button`, `EmptyState`, `HelpCard`, and `Alert`. Add the `pending-processing` help card before the pending list. Replace labels with:

```ts
const actionLabel = item.status === "failed" ? t("pending.retryProcessing") : t("pending.processItem");
const statusLabel = item.status === "failed" ? t("pending.failed") : t("pending.awaiting");
const detailLabel = item.errorMessage || t("pending.savedLocally");
```

Use `Button variant="outline"` for retry buttons and `EmptyState` when the list is empty.

In `src/components/SearchView.tsx`, import `useI18n`, `Input`, `EmptyState`, `HelpCard`, and `Card`. Add the `search-scope` help card above the search panel. Replace the input label, placeholder, match count, and empty state with i18n keys:

```tsx
<label htmlFor="search-inbox">{t("search.label")}</label>
<Input id="search-inbox" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("search.placeholder")} />
<span>{t("search.matches", { count: filteredItems.length })}</span>
<EmptyState title={t("search.emptyTitle")} body={t("search.emptyBody")} />
```

- [ ] **Step 4: Run view tests**

Run:

```bash
npm run test -- src/__tests__/search-view.test.tsx src/__tests__/app-reminder.test.tsx src/__tests__/app-retry.test.ts
```

Expected: pass.

- [ ] **Step 5: Commit view localization**

Run:

```bash
git add src/components/TodayView.tsx src/components/PendingView.tsx src/components/SearchView.tsx src/__tests__/app-reminder.test.tsx src/__tests__/app-retry.test.ts src/__tests__/search-view.test.tsx
git commit -m "feat: localize core inbox views"
```

---

### Task 6: Settings Language Control and Grouped UI

**Files:**
- Modify: `src/components/SettingsView.tsx`
- Modify: `src/__tests__/settings-view.test.tsx`
- Modify: `src/i18n/messages.ts`

- [ ] **Step 1: Write Settings language tests**

Modify `src/__tests__/settings-view.test.tsx` to use `renderWithI18n`. Add:

```tsx
it("switches language preference from Settings", async () => {
  renderWithI18n(<SettingsView />, {
    languagePreference: "en-US",
    systemLanguage: "en-US",
  });

  await userEvent.selectOptions(screen.getByLabelText("Current language"), "zh-CN");

  expect(screen.getByRole("heading", { name: "语言" })).toBeInTheDocument();
  expect(window.localStorage.getItem("ai-inbox.language-preference")).toBe("zh-CN");
});

it("shows Chinese watched-folder labels", () => {
  renderWithI18n(<SettingsView />, { languagePreference: "zh-CN" });

  expect(screen.getByLabelText("文件夹路径")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "添加文件夹" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "立即扫描" })).toBeDisabled();
});
```

Update existing English assertions to render through `renderWithI18n(<SettingsView />)`.

- [ ] **Step 2: Run failing Settings tests**

Run:

```bash
npm run test -- src/__tests__/settings-view.test.tsx
```

Expected: fail because Settings lacks a language section and still uses inline English strings.

- [ ] **Step 3: Implement language controls and grouped Settings**

In `src/components/SettingsView.tsx`, import:

```tsx
import { FolderPlus, FolderSearch } from "lucide-react";
import { useI18n } from "../i18n/useI18n";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, HelpCard, Input, Select, Tabs } from "./ui";
import type { LanguagePreference } from "../i18n/language";
```

Use:

```ts
const { preference, setPreference, t } = useI18n();
```

Define localized AI mode options inside the component:

```ts
const aiModeOptions = [
  { label: t("settings.aiMode.basic"), value: "basic" },
  { label: t("settings.aiMode.openai"), value: "open_ai_compatible" },
  { label: t("settings.aiMode.ollama"), value: "ollama" },
] as const;
```

Add a language card at the top:

```tsx
<Card className="settings-section" aria-labelledby="language-heading">
  <CardHeader>
    <CardTitle id="language-heading">{t("settings.language.title")}</CardTitle>
    <CardDescription>{t("settings.language.description")}</CardDescription>
  </CardHeader>
  <CardContent>
    <label className="field-label" htmlFor="language-select">{t("settings.language.current")}</label>
    <Select
      id="language-select"
      value={preference}
      onChange={(event) => setPreference(event.target.value as LanguagePreference)}
    >
      <option value="system">{t("settings.language.system")}</option>
      <option value="zh-CN">{t("settings.language.zh")}</option>
      <option value="en-US">{t("settings.language.en")}</option>
    </Select>
  </CardContent>
</Card>
```

Add the `settings-privacy` help card after the language card. Replace `segmented-control` with `Tabs` for AI mode. Replace all inputs with `Input`, all buttons with `Button`, all inline style blocks with CSS classes. Use localized watch-folder status messages:

```ts
setWatchFolderStatus({ kind: "info", message: t("settings.watch.checkingFolder") });
setWatchFolderStatus({ kind: "success", message: t("settings.watch.folderAdded") });
setWatchFolderStatus({ kind: "info", message: t("settings.watch.scanningFolder") });
```

For import results:

```ts
const successMessage =
  result.items.length === 1
    ? t("settings.watch.importedOne")
    : t("settings.watch.imported", { count: result.items.length });
const message =
  result.failedCount > 0
    ? t("settings.watch.importedWithFailures", { count: result.items.length, failed: result.failedCount })
    : successMessage;
```

- [ ] **Step 4: Run Settings tests**

Run:

```bash
npm run test -- src/__tests__/settings-view.test.tsx
```

Expected: pass.

- [ ] **Step 5: Commit Settings refresh**

Run:

```bash
git add src/components/SettingsView.tsx src/__tests__/settings-view.test.tsx src/i18n/messages.ts
git commit -m "feat: add settings language controls"
```

---

### Task 7: README and GitHub Presentation

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace README with bilingual product copy**

Use this section order in `README.md`:

```md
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
```

- [ ] **Step 2: Check README links**

Run:

```bash
rg -n "github.com/zixuanjiang332/ai-inbox/releases|Ctrl\\+Shift\\+Space|v0.2" README.md
```

Expected: output contains the release URL, shortcut, and roadmap version.

- [ ] **Step 3: Commit README refresh**

Run:

```bash
git add README.md
git commit -m "docs: refresh bilingual README"
```

---

### Task 8: Full Verification, Visual Check, and PR Handoff

**Files:**
- Modify: files revealed by verification failures in previous tasks.

- [ ] **Step 1: Run frontend tests**

Run:

```bash
npm run test
```

Expected: all Vitest suites pass.

- [ ] **Step 2: Run frontend build**

Run:

```bash
npm run build
```

Expected: TypeScript and Vite build complete successfully.

- [ ] **Step 3: Run Rust tests**

Run:

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

Expected: Rust test suite passes.

- [ ] **Step 4: Run Tauri packaging**

Run:

```bash
npm run tauri:build
```

Expected: Windows bundle builds successfully.

- [ ] **Step 5: Start local app preview for visual review**

Run:

```bash
npm run dev -- --host 127.0.0.1 --port 59100
```

Expected: Vite serves the app at `http://127.0.0.1:59100/`. Check these manually:

- Chinese system-language rendering shows `收集箱`, `今日`, `待处理`, `搜索`, `设置`.
- English preference rendering shows `Inbox`, `Today`, `Pending`, `Search`, `Settings`.
- Help cards are visible once and stay dismissed after clicking the dismiss icon.
- Capture buttons fit at 320px width and desktop width.
- Settings language select is visible above provider and privacy controls.
- No text overlaps in sidebar, topbar, capture panel, summary band, search panel, settings cards, or item cards.

- [ ] **Step 6: Commit verification fixes**

If Step 1 through Step 5 required code changes, commit the fixes:

```bash
git add src README.md
git commit -m "fix: complete i18n UI verification"
```

If no files changed, skip this commit.

- [ ] **Step 7: Push branch and open PR**

Run:

```bash
git status --short
git push -u origin codex/i18n-shadcn-ui-refresh
gh pr create --base main --head codex/i18n-shadcn-ui-refresh --title "feat: add bilingual UI refresh" --body "## Summary
- add local Chinese/English i18n with Settings language controls
- add local shadcn-inspired UI primitives and contextual help cards
- refresh README for bilingual open-source presentation

## Verification
- npm run test
- npm run build
- cargo test --manifest-path src-tauri/Cargo.toml
- npm run tauri:build"
```

Expected: branch is pushed and GitHub returns a pull request URL.

---

## Self-Review Checklist

- Spec coverage: Tasks 1, 3, 4, 5, and 6 cover bilingual UI, system default, Settings override, persistence, localized primary views, statuses, reminders, and help cards. Task 2 covers local UI primitives and help-card dismissal. Task 7 covers README and GitHub presentation. Task 8 covers build, tests, packaging, visual checks, push, and PR.
- Type consistency: `LanguagePreference`, `SupportedLanguage`, `MessageKey`, `HelpCardId`, and stable `ViewId` names are introduced before later tasks consume them.
- Persistence consistency: language uses `ai-inbox.language-preference`; dismissed help cards use `ai-inbox.dismissed-help-cards`.
- Release consistency: this plan targets branch `codex/i18n-shadcn-ui-refresh` and PR into `main`; tagging `v0.2.0` happens only after review, CI, and packaging assets are ready.
