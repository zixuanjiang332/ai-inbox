import { useState } from "react";

const aiModes = [
  { label: "Basic", value: "basic" },
  { label: "Cloud API", value: "cloud" },
  { label: "Ollama", value: "ollama" },
] as const;

type AiMode = (typeof aiModes)[number]["value"];

export default function SettingsView() {
  const [aiMode, setAiMode] = useState<AiMode>("basic");
  const [localOnly, setLocalOnly] = useState(true);
  const [sendForEnrichment, setSendForEnrichment] = useState(false);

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
          <span>{aiMode}</span>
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
            placeholder="http://localhost:11434/v1"
            disabled={localOnly}
          />
        </label>
        <label>
          Model
          <input type="text" placeholder="llama3.1 or gpt-4o-mini" disabled={localOnly} />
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
