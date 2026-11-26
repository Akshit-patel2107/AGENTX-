import React, { useState } from 'react';
import { Check, Play, RotateCcw, Save } from 'lucide-react';
import { DEFAULT_AGENT_CONFIG } from '../engine/agent';
import { AgentConfig } from '../engine/types';
import { Panel } from '../components/UiPrimitives';

interface AgentConfigPageProps {
  config: AgentConfig;
  onUpdateConfig: (next: AgentConfig) => void;
  onSaveExperimentConfig: (experimentName: string) => void;
  onRunExperiment: (experimentName: string) => void;
}

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ title, description, checked, onChange }) => (
  <label className="flex items-start justify-between gap-4 cursor-pointer group">
    <div className="min-w-0">
      <div className="text-[13px] font-medium text-[#EDF3FC] group-hover:text-white transition-colors">
        {title}
      </div>
      <p className="text-[11.5px] text-[#6F8098] mt-0.5 leading-relaxed">{description}</p>
    </div>
    <span className="relative inline-flex items-center shrink-0 mt-0.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <span className="w-9 h-5 rounded-full bg-[#192331] border border-[#283445] peer-checked:bg-[#153740] peer-checked:border-[#49D5E6]/70 transition-colors" />
      <span className="absolute left-0.5 top-0.5 w-4 h-4 rounded-full bg-[#9FB0C6] peer-checked:translate-x-4 peer-checked:bg-[#49D5E6] transition-transform" />
    </span>
  </label>
);

export const AgentConfigPage: React.FC<AgentConfigPageProps> = ({
  config,
  onUpdateConfig,
  onSaveExperimentConfig,
  onRunExperiment
}) => {
  const [experimentName, setExperimentName] = useState(config.name);
  const [feedback, setFeedback] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2400);
  };

  const handleSave = () => {
    const cleanName = experimentName.trim() || 'Untitled AgentX Config';
    onUpdateConfig({ ...config, name: cleanName });
    onSaveExperimentConfig(cleanName);
    notify(`Configuration "${cleanName}" saved to Experiment Vault.`);
  };

  const handleRun = () => {
    const cleanName = experimentName.trim() || 'Untitled AgentX Experiment';
    onUpdateConfig({ ...config, name: cleanName });
    onRunExperiment(cleanName);
    notify(`Evaluated "${cleanName}" and archived benchmark metrics in Experiment Vault.`);
  };

  const handleReset = () => {
    onUpdateConfig({ ...DEFAULT_AGENT_CONFIG });
    setExperimentName(DEFAULT_AGENT_CONFIG.name);
    notify('Restored default AgentX safety parameters.');
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Header & Experiment Actions */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Agent Configuration
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Every control below directly governs the live streaming parser, search policy, and
            commit guardrails across the workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={experimentName}
            onChange={(e) => setExperimentName(e.target.value)}
            aria-label="Experiment configuration name"
            placeholder="Experiment name..."
            className="px-3 py-2 rounded-[10px] border border-[#283445] bg-[#0B0F15] text-xs font-mono-tech text-[#EDF3FC] focus:border-[#49D5E6] focus:outline-none w-56"
          />
          <button
            type="button"
            onClick={handleRun}
            className="px-3.5 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Experiment</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Save className="w-3.5 h-3.5 text-[#8C7BFF]" />
            <span>Save Configuration</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 rounded-[10px] border border-[#202A38] bg-[#0B0F15] hover:border-[#35465B] text-xs font-medium text-[#9FB0C6] hover:text-[#EDF3FC] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-[12px] border border-[#36C994]/50 bg-[#36C994]/10 px-4 py-3 text-xs font-mono-tech text-[#36C994] flex items-center gap-2 animate-token-arrive">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* 1. Streaming Parser */}
        <Panel
          title="1. Streaming Parser & Language"
          subtitle="Token normalization, fuzzy matching, Hinglish cues, and negation rules"
        >
          <div className="space-y-4">
            <ToggleRow
              title="Typo Tolerance (Levenshtein)"
              description='Recovers misspellings such as "blak runing shoos" during live tokenization.'
              checked={config.typoTolerance}
              onChange={(checked) => onUpdateConfig({ ...config, typoTolerance: checked })}
            />

            <div className="pt-4 border-t border-[#202A38]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-fuzzy" className="font-medium text-[#EDF3FC]">
                  Fuzzy Match Threshold
                </label>
                <span className="font-mono-tech text-[#49D5E6] tabular-nums">
                  {config.fuzzyMatchThreshold.toFixed(2)}
                </span>
              </div>
              <input
                id="cfg-fuzzy"
                type="range"
                min={0.65}
                max={0.95}
                step={0.01}
                disabled={!config.typoTolerance}
                value={config.fuzzyMatchThreshold}
                onChange={(e) =>
                  onUpdateConfig({ ...config, fuzzyMatchThreshold: Number(e.target.value) })
                }
                className="w-full accent-[#49D5E6] disabled:opacity-40"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Higher thresholds require closer character similarity before snapping typos.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <ToggleRow
                title="Hinglish / Code-Mix Normalization"
                description="Maps Hindi commerce cues (kaala, safed, joote, hazaar, chahiye) into canonical slots."
                checked={config.hinglishNormalization}
                onChange={(checked) =>
                  onUpdateConfig({ ...config, hinglishNormalization: checked })
                }
              />
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <ToggleRow
                title="Strict Negative Constraints"
                description='Explicitly excludes negated colours or brands ("not black", "black nahi") from candidates.'
                checked={config.strictNegation}
                onChange={(checked) => onUpdateConfig({ ...config, strictNegation: checked })}
              />
            </div>
          </div>
        </Panel>

        {/* 2. Decision Policy & Guardrails */}
        <Panel
          title="2. Commit Safety & Calibration"
          subtitle="Commitment confidence floor, stability streak, and correction lockout"
        >
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-commit-thresh" className="font-medium text-[#EDF3FC]">
                  Commit Confidence Threshold
                </label>
                <span className="font-mono-tech text-[#36C994] tabular-nums">
                  {Math.round(config.commitConfidenceThreshold * 100)}%
                </span>
              </div>
              <input
                id="cfg-commit-thresh"
                type="range"
                min={0.6}
                max={0.95}
                step={0.01}
                value={config.commitConfidenceThreshold}
                onChange={(e) =>
                  onUpdateConfig({ ...config, commitConfidenceThreshold: Number(e.target.value) })
                }
                className="w-full accent-[#36C994]"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Minimum calibrated confidence required before AgentX authorizes COMMIT.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-stability" className="font-medium text-[#EDF3FC]">
                  Minimum Stability Window
                </label>
                <span className="font-mono-tech text-[#49D5E6] tabular-nums">
                  {config.minStabilityTokens} token(s)
                </span>
              </div>
              <input
                id="cfg-stability"
                type="range"
                min={1}
                max={4}
                step={1}
                value={config.minStabilityTokens}
                onChange={(e) =>
                  onUpdateConfig({ ...config, minStabilityTokens: Number(e.target.value) })
                }
                className="w-full accent-[#49D5E6]"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Consecutive tokens the top candidate must remain unchanged prior to early commit.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-lockout" className="font-medium text-[#EDF3FC]">
                  Correction Lockout Cooldown
                </label>
                <span className="font-mono-tech text-[#E8B45A] tabular-nums">
                  {config.correctionLockoutTokens} token(s)
                </span>
              </div>
              <input
                id="cfg-lockout"
                type="range"
                min={0}
                max={3}
                step={1}
                value={config.correctionLockoutTokens}
                onChange={(e) =>
                  onUpdateConfig({ ...config, correctionLockoutTokens: Number(e.target.value) })
                }
                className="w-full accent-[#E8B45A]"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Forced WAIT tokens immediately after a correction or contradiction is detected.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <ToggleRow
                title="Require Unique Candidate or Margin"
                description="Blocks early commitment whenever multiple close candidates tie on active constraints."
                checked={config.requireUniqueOrTopMargin}
                onChange={(checked) =>
                  onUpdateConfig({ ...config, requireUniqueOrTopMargin: checked })
                }
              />
            </div>
          </div>
        </Panel>

        {/* 3. Search Intelligence Policy */}
        <Panel
          title="3. Search Budget & Caching"
          subtitle="Catalogue query cap, information-gain floor, and signature cache"
        >
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-max-search" className="font-medium text-[#EDF3FC]">
                  Max Searches per Request
                </label>
                <span className="font-mono-tech text-[#49D5E6] tabular-nums">
                  {config.maxSearchesPerRequest}
                </span>
              </div>
              <input
                id="cfg-max-search"
                type="range"
                min={1}
                max={8}
                step={1}
                value={config.maxSearchesPerRequest}
                onChange={(e) =>
                  onUpdateConfig({ ...config, maxSearchesPerRequest: Number(e.target.value) })
                }
                className="w-full accent-[#49D5E6]"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Hard query ceiling enforced per shopper session to prevent wasteful searches.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="cfg-info-gain" className="font-medium text-[#EDF3FC]">
                  Min Information Gain to Search
                </label>
                <span className="font-mono-tech text-[#49D5E6] tabular-nums">
                  {Math.round(config.searchInfoGainThreshold * 100)}%
                </span>
              </div>
              <input
                id="cfg-info-gain"
                type="range"
                min={0.05}
                max={0.6}
                step={0.01}
                value={config.searchInfoGainThreshold}
                onChange={(e) =>
                  onUpdateConfig({ ...config, searchInfoGainThreshold: Number(e.target.value) })
                }
                className="w-full accent-[#49D5E6]"
              />
              <p className="text-[11.5px] text-[#6F8098] mt-1.5">
                Minimum fractional candidate reduction required to trigger a catalogue query.
              </p>
            </div>

            <div className="pt-4 border-t border-[#202A38]">
              <ToggleRow
                title="Enable Query-Signature Cache"
                description="Serves repeated constraint combinations at zero budget cost after corrections."
                checked={config.enableSearchCache}
                onChange={(checked) => onUpdateConfig({ ...config, enableSearchCache: checked })}
              />
            </div>

            <div className="pt-4 border-t border-[#202A38] text-[11px] font-mono-tech text-[#6F8098] space-y-1">
              <div>Active Config ID: {config.id}</div>
              <div>Live Scope: Simulator · Benchmark Arena · Robustness Lab</div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};
