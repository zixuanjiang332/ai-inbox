import { useCallback, useEffect, useState } from "react";
import * as api from "../lib/api";
import type {
  ApplyAssistantProposalInput,
  AssistantActionHistoryEntry,
  AssistantActionRequest,
  AssistantActionResult,
  RunAssistantActionV2Input,
  SavedAssistantAction,
} from "../lib/types";

const apiSurface = api as Partial<typeof api>;

function optionalApiFunction<TKey extends keyof typeof api>(
  key: TKey,
): (typeof api)[TKey] | undefined {
  try {
    const candidate = apiSurface[key];
    return typeof candidate === "function" ? (candidate as (typeof api)[TKey]) : undefined;
  } catch {
    return undefined;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function fromLegacyResult(
  response: Awaited<ReturnType<typeof api.runAssistantAction>>,
): AssistantActionResult {
  return {
    title: response.title,
    body: response.body,
    itemIds: response.itemIds,
    proposals: [],
    providerUsed: false,
  };
}

function legacyInput(input: RunAssistantActionV2Input): AssistantActionRequest {
  return {
    action: input.actionKind,
    text: input.scope.text ?? input.scope.query,
    itemId: input.scope.itemId,
    query: input.scope.query,
    apiKey: input.apiKey,
  };
}

export function useCommandActions({ enabled = true }: { enabled?: boolean } = {}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AssistantActionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedActions, setSavedActions] = useState<SavedAssistantAction[]>([]);
  const [history, setHistory] = useState<AssistantActionHistoryEntry[]>([]);

  const refreshResources = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const [saved, recent] = await Promise.all([
      optionalApiFunction("listSavedAssistantActions")
        ? optionalApiFunction("listSavedAssistantActions")!()
        : Promise.resolve([]),
      optionalApiFunction("listAssistantActionHistory")
        ? optionalApiFunction("listAssistantActionHistory")!(8)
        : Promise.resolve([]),
    ]);
    setSavedActions(saved);
    setHistory(recent);
  }, [enabled]);

  useEffect(() => {
    void refreshResources().catch((loadError) => setError(errorMessage(loadError)));
  }, [refreshResources]);

  const runAction = useCallback(
    async (input: RunAssistantActionV2Input) => {
      setBusy(true);
      setError(null);
      try {
        const runAssistantActionV2 = optionalApiFunction("runAssistantActionV2");
        const runAssistantAction = optionalApiFunction("runAssistantAction");
        const response =
          runAssistantActionV2
            ? await runAssistantActionV2(input)
            : runAssistantAction
              ? fromLegacyResult(await runAssistantAction(legacyInput(input)))
              : null;
        if (!response) {
          throw new Error("Assistant actions are unavailable.");
        }
        setResult(response);
        void refreshResources();
        return response;
      } catch (runError) {
        setError(errorMessage(runError));
        throw runError;
      } finally {
        setBusy(false);
      }
    },
    [refreshResources],
  );

  const applyProposal = useCallback(
    async (input: ApplyAssistantProposalInput) => {
      const applyAssistantProposal = optionalApiFunction("applyAssistantProposal");
      if (!applyAssistantProposal) {
        return null;
      }
      setBusy(true);
      setError(null);
      try {
        const response = await applyAssistantProposal(input);
        setResult(response);
        void refreshResources();
        return response;
      } catch (applyError) {
        setError(errorMessage(applyError));
        throw applyError;
      } finally {
        setBusy(false);
      }
    },
    [refreshResources],
  );

  return {
    busy,
    result,
    error,
    savedActions,
    history,
    runAction,
    applyProposal,
  };
}
