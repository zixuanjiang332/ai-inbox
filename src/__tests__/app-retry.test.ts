import { describe, expect, it } from "vitest";
import { mergeRetryResult } from "../App";
import { fixtureItems } from "../lib/fixtures";

describe("mergeRetryResult", () => {
  it("preserves relationships when retry returns a non-hydrated item", () => {
    const existing = fixtureItems[0];
    const updated = {
      ...existing,
      title: "Updated after retry",
      summary: "Processing completed after retry.",
      status: "processed" as const,
      tags: [],
      todos: [],
      reminders: [],
    };

    const merged = mergeRetryResult(existing, updated);

    expect(merged.title).toBe("Updated after retry");
    expect(merged.summary).toBe("Processing completed after retry.");
    expect(merged.tags).toBe(existing.tags);
    expect(merged.todos).toBe(existing.todos);
    expect(merged.reminders).toBe(existing.reminders);
  });
});
