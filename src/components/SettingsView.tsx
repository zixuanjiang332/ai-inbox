import { useState } from "react";

const aiModes = [
  { label: "Basic", value: "basic" },
  { label: "OpenAI-compatible API", value: "open_ai_compatible" },
  { label: "Ollama local endpoint", value: "ollama" },
] as const;

type AiMode = (typeof aiModes)[number]["value"];

export default function SettingsView() {
  const [aiMode, setAiMode] = useState<AiMode>("basic");
  const [localOnly, setLocalOnly] = useState(true);
  const [sendForEnrichment, setSendForEnrichment] = useState(false);
  const activeModeLabel = aiModes.find((mode) => mode.value === aiMode)?.label ?? "Basic";

  function handleLocalOnlyChange(enabled: boolean) {
    setLocalOnly(enabled);
    if (enabled) {
      setSendForEnrichment(false);
    }
  }

  return (
    <div className="settings-grid">
      <section className="settings-section" aria-labelledby="ai-mode-heading">
        <div className="settings-section-header">
          <h2 id="ai-mode-heading">AI mode</h2>
          <span>{activeModeLabel}</span>
        </div>
        <div className="segmented-control" aria-label="AI mode">
          {aiModes.map((mode) => (
            <label
              className={aiMode === mode.value ? "active" : ""}
              key={mode.value}
            >
              <input
                type="radio"
                name="ai-mode"
                value={mode.value}
                checked={aiMode === mode.value}
                onChange={() => setAiMode(mode.value)}
              />
              {mode.label}
            </label>
          ))}
        </div>
      </section>

      <section className="settings-section" aria-labelledby="provider-heading">
        <div className="settings-section-header">
          <h2 id="provider-heading">Provider</h2>
          <span>{localOnly ? "Local only" : "Configured"}</span>
        </div>
        <label>
          Base URL
          <input
            type="url"
            placeholder="https://api.example.com/v1 or http://localhost:11434/v1"
            disabled={localOnly}
          />
        </label>
        <label>
          Model
          <input
            type="text"
            placeholder="gpt-4o-mini, deepseek-chat, qwen-plus, llama3.1"
            disabled={localOnly}
          />
        </label>
        <label>
          API key
          <input type="password" placeholder="Stored by the desktop app" disabled={localOnly} />
        </label>
      </section>

      <section className="settings-section" aria-labelledby="privacy-heading">
        <div className="settings-section-header">
          <h2 id="privacy-heading">Privacy</h2>
          <span>Capture handling</span>
        </div>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={localOnly}
            onChange={(event) => handleLocalOnlyChange(event.target.checked)}
          />
          <span>Local-only mode</span>
        </label>
        <label className="toggle-row">
          <input
            type="checkbox"
            checked={!localOnly && sendForEnrichment}
            disabled={localOnly}
            onChange={(event) => setSendForEnrichment(event.target.checked)}
          />
          <span>Send captured text to provider</span>
        </label>
        <label className="toggle-row">
          <input type="checkbox" defaultChecked />
          <span>Keep original captures on this device</span>
        </label>
      </section>
    </div>
  );
}
