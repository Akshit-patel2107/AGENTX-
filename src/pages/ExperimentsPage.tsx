import React, { useState } from 'react';
import { Check, Copy, Download, FlaskConical, RotateCcw } from 'lucide-react';
import { ExperimentRecord, NavigationPageId } from '../engine/types';
import { EmptyState, Panel } from '../components/UiPrimitives';

interface ExperimentsPageProps {
  experiments: ExperimentRecord[];
  onRestoreConfig: (exp: ExperimentRecord) => void;
  onDuplicateExperiment: (exp: ExperimentRecord) => void;
  onNavigate: (page: NavigationPageId) => void;
}

export const ExperimentsPage: React.FC<ExperimentsPageProps> = ({
  experiments,
  onRestoreConfig,
  onDuplicateExperiment,
  onNavigate
}) => {
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [restoredId, setRestoredId] = useState<string | null>(null);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleExport = (exp: ExperimentRecord) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(exp, null, 2)).catch(() => {});
    }
    setCopiedId(exp.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleRestore = (exp: ExperimentRecord) => {
    onRestoreConfig(exp);
    setRestoredId(exp.id);
    setTimeout(() => setRestoredId(null), 1800);
  };

  const compared = compareIds
    .map((id) => experiments.find((e) => e.id === id))
    .filter((e): e is ExperimentRecord => Boolean(e));

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Experiment Vault
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Archive, compare, duplicate, and restore versioned AgentX policy configurations and
            verified benchmark snapshots.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('agent-configuration')}
          className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] whitespace-nowrap transition-colors"
        >
          New Experiment in Config Lab
        </button>
      </div>

      {experiments.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="w-5 h-5 text-[#49D5E6]" />}
          title="No archived experiments yet"
          description="Run an evaluation in Benchmark Arena or save a policy configuration in Agent Configuration to archive versioned experiments here."
          actionLabel="Open Agent Configuration"
          onAction={() => onNavigate('agent-configuration')}
        />
      ) : (
        <>
          {compared.length === 2 && (
            <Panel
              title={`Side-by-Side Comparison: ${compared[0].version} vs ${compared[1].version}`}
              subtitle="Direct parameter and measured benchmark delta between selected experiments"
              rightSlot={
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="text-xs text-[#9FB0C6] hover:text-[#EDF3FC]"
                >
                  Clear Compare
                </button>
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse font-mono-tech tabular-nums">
                  <thead>
                    <tr className="border-b border-[#202A38] text-[#6F8098] uppercase text-[10.5px]">
                      <th className="py-2.5 pr-4 font-medium">Dimension</th>
                      <th className="py-2.5 pr-4 font-medium text-[#49D5E6]">
                        {compared[0].version} · {compared[0].name}
                      </th>
                      <th className="py-2.5 font-medium text-[#8C7BFF]">
                        {compared[1].version} · {compared[1].name}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#202A38]">
                    {[
                      {
                        label: 'Accuracy',
                        a: compared[0].benchmark ? `${compared[0].benchmark.agentx.accuracyPct}%` : 'Not evaluated',
                        b: compared[1].benchmark ? `${compared[1].benchmark.agentx.accuracyPct}%` : 'Not evaluated'
                      },
                      {
                        label: 'Early Commit Rate',
                        a: compared[0].benchmark ? `${compared[0].benchmark.agentx.earlyCommitRatePct}%` : '—',
                        b: compared[1].benchmark ? `${compared[1].benchmark.agentx.earlyCommitRatePct}%` : '—'
                      },
                      {
                        label: 'Wrong Commits',
                        a: compared[0].benchmark ? String(compared[0].benchmark.agentx.wrongCommits) : '—',
                        b: compared[1].benchmark ? String(compared[1].benchmark.agentx.wrongCommits) : '—'
                      },
                      {
                        label: 'Searches / Request',
                        a: compared[0].benchmark ? compared[0].benchmark.agentx.searchesPerRequest.toFixed(2) : '—',
                        b: compared[1].benchmark ? compared[1].benchmark.agentx.searchesPerRequest.toFixed(2) : '—'
                      },
                      {
                        label: 'Commit Confidence Floor',
                        a: `${Math.round(compared[0].config.commitConfidenceThreshold * 100)}%`,
                        b: `${Math.round(compared[1].config.commitConfidenceThreshold * 100)}%`
                      },
                      {
                        label: 'Correction Lockout',
                        a: `${compared[0].config.correctionLockoutTokens} tokens`,
                        b: `${compared[1].config.correctionLockoutTokens} tokens`
                      },
                      {
                        label: 'Max Search Budget',
                        a: String(compared[0].config.maxSearchesPerRequest),
                        b: String(compared[1].config.maxSearchesPerRequest)
                      }
                    ].map((row) => (
                      <tr key={row.label} className="hover:bg-[#151D28]/60">
                        <td className="py-2.5 pr-4 font-sans text-[#9FB0C6]">{row.label}</td>
                        <td className="py-2.5 pr-4 text-[#EDF3FC]">{row.a}</td>
                        <td className="py-2.5 text-[#EDF3FC]">{row.b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <Panel
            title={`Archived Experiments (${experiments.length})`}
            subtitle="Select any two rows to compare metrics and configuration snapshots side-by-side"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech uppercase text-[10.5px]">
                    <th className="py-2.5 pr-3 font-medium">Compare</th>
                    <th className="py-2.5 pr-3 font-medium">Version / Name</th>
                    <th className="py-2.5 pr-3 font-medium">Dataset</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Accuracy</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Earliness</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Wrong</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Searches</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202A38]">
                  {experiments.map((exp) => {
                    const isChecked = compareIds.includes(exp.id);
                    const b = exp.benchmark?.agentx;
                    return (
                      <tr key={exp.id} className="hover:bg-[#151D28]/60 transition-colors">
                        <td className="py-3 pr-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCompare(exp.id)}
                            aria-label={`Select ${exp.name} for comparison`}
                            className="accent-[#49D5E6]"
                          />
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-medium text-[#EDF3FC]">
                            <span className="font-mono-tech text-[#49D5E6] mr-2">{exp.version}</span>
                            {exp.name}
                          </div>
                          <div className="text-[11px] font-mono-tech text-[#6F8098] mt-0.5">
                            {new Date(exp.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit'
                            })}{' '}
                            · Floor {Math.round(exp.config.commitConfidenceThreshold * 100)}% ·
                            Lockout {exp.config.correctionLockoutTokens} · Budget{' '}
                            {exp.config.maxSearchesPerRequest}
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-mono-tech text-[#9FB0C6] uppercase">
                          {exp.dataset}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#36C994]">
                          {b ? `${b.accuracyPct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#49D5E6]">
                          {b ? `${b.earlyCommitRatePct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#EDF3FC]">
                          {b ? b.wrongCommits : '—'}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#9FB0C6]">
                          {b ? b.searchesPerRequest.toFixed(2) : '—'}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRestore(exp)}
                              className="px-2.5 py-1.5 rounded-[8px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/70 text-[11px] text-[#EDF3FC] inline-flex items-center gap-1 transition-colors"
                              title="Restore this configuration into active AgentX engine"
                            >
                              {restoredId === exp.id ? (
                                <Check className="w-3 h-3 text-[#36C994]" />
                              ) : (
                                <RotateCcw className="w-3 h-3" />
                              )}
                              <span>{restoredId === exp.id ? 'Restored' : 'Restore'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateExperiment(exp)}
                              className="p-1.5 rounded-[8px] border border-[#283445] bg-[#151D28] hover:border-[#35465B] text-[#9FB0C6] hover:text-[#EDF3FC] transition-colors"
                              aria-label={`Duplicate ${exp.name}`}
                              title="Duplicate experiment"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExport(exp)}
                              className="p-1.5 rounded-[8px] border border-[#283445] bg-[#151D28] hover:border-[#35465B] text-[#9FB0C6] hover:text-[#EDF3FC] transition-colors"
                              aria-label={`Export ${exp.name} JSON`}
                              title="Copy JSON"
                            >
                              {copiedId === exp.id ? (
                                <Check className="w-3.5 h-3.5 text-[#36C994]" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};
