import type { InboxItem } from "./types";

export const fixtureItems: InboxItem[] = [
  {
    id: "fixture-1",
    sourceType: "clipboard",
    sourceLabel: "Clipboard",
    title: "客户反馈：登录验证码收不到",
    summary: "用户反馈登录时收不到验证码，需要检查短信通道并在今天下班前回复。",
    extractedText: "客户说登录验证码一直收不到，请今天下班前回复处理进展。",
    originalText: "客户说登录验证码一直收不到，请今天下班前回复处理进展。",
    filePath: null,
    createdAt: "2026-05-06T09:30:00+08:00",
    updatedAt: "2026-05-06T09:30:00+08:00",
    status: "processed",
    importance: "high",
    errorMessage: null,
    archivedAt: null,
    deletedAt: null,
    processedAt: "2026-05-06T09:31:00+08:00",
    processingAttempts: 1,
    lastProcessedAt: "2026-05-06T09:31:00+08:00",
    tags: [{ id: "tag-work", name: "工作", color: "#2563eb" }],
    todos: [
      {
        id: "todo-1",
        itemId: "fixture-1",
        text: "回复验证码问题处理进展",
        completed: false,
        dueAt: "2026-05-06T18:00:00+08:00",
        createdAt: "2026-05-06T09:30:00+08:00"
      }
    ],
    reminders: [
      {
        id: "reminder-1",
        itemId: "fixture-1",
        text: "回复验证码问题处理进展",
        remindAt: "2026-05-06T17:30:00+08:00",
        status: "scheduled"
      }
    ]
  }
];
