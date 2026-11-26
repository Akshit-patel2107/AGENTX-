import React, { useMemo, useState } from 'react';
import { Check, Download, FileSpreadsheet, Play } from 'lucide-react';
import { BenchmarkRunResult } from '../engine/types';
import { EmptyState, Panel } from '../components/UiPrimitives';

interface EvaluationReportsPageProps {
  benchmark: BenchmarkRunResult | null;
  onRunEvaluation: () => void;
  onLoadInSimulator: (prompt: string) => void;
}

export const EvaluationReportsPage: React.FC<EvaluationReportsPageProps> = ({
  benchmark,
  onRunEvaluation,
  onLoadInSimulator
}) => {
  const [filter, setFilter] = useState<'ALL' | 'EARLY' | 'ADVANTAGE' | 'WRONG'>('ALL');
  const [copiedCsv, setCopiedCsv] = useState(false);

  const filteredCases = useMemo(() => {
    if (!benchmark) return [];
    if (filter === 'EARLY') {
      return benchmark.cases.filter(
        (c) => c.agentxCommitToken !== null && c.agentxCommitToken < c.totalTokens - 1
      );
    }
    if (filter === 'ADVANTAGE') {
      return benchmark.cases.filter((c) => c.agentxCorrect && !c.baselineCorrect);
    }
    if (filter === 'WRONG') {
      return benchmark.cases.filter((c) => c.agentxWrongCommit || c.baselineWrongCommit);
    }
    return benchmark.cases;
  }, [benchmark, filter]);

  const handleExportCsv = () => {
    if (!benchmark) return;
    const header =
      'caseId,suite,category,agentxCorrect,baselineCorrect,agentxCommitToken,totalTokens,agentxSearches,baselineSearches,agentxCommittedName';
    const rows = benchmark.cases.map((c) =>
      [
        c.caseId,
        c.suite,
        `"${c.category}"`,
        c.agentxCorrect,
        c.baselineCorrect,
        c.agentxCommitToken ?? 'WAIT',
        c.totalTokens,
        c.agentxSearches,
        c.baselineSearches,
        `"${c.agentxCommittedName ?? 'ABSTAIN'}"`
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(csv).catch(() => {});
    }
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 1800);
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Evaluation Reports
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Case-by-case benchmark audit trail comparing AgentX against the baseline across every
            streaming request.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {benchmark && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copiedCsv ? (
                <Check className="w-3.5 h-3.5 text-[#36C994]" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{copiedCsv ? 'Copied CSV' : 'Copy CSV Report'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRunEvaluation}
            className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{benchmark ? 'Refresh Report' : 'Run First Evaluation'}</span>
          </button>
        </div>
      </div>

      {!benchmark ? (
        <EmptyState
          icon={<FileSpreadsheet className="w-5 h-5 text-[#49D5E6]" />}
          title="No evaluation report available"
          description="Execute a benchmark evaluation to generate the full per-request audit table comparing AgentX and Baseline commitments."
          actionLabel="Run First Evaluation"
          onAction={onRunEvaluation}
        />
      ) : (
        <Panel
          title={`Request Audit Log (${filteredCases.length} of ${benchmark.cases.length} cases)`}
          subtitle={`Run ${benchmark.id} · Dataset: ${benchmark.datasetName} · Policy: ${benchmark.configSnapshot.name}`}
          wrapHeader
          rightSlot={
            <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[#0B0F15] border border-[#202A38]">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'EARLY', label: 'Early Commits' },
                  { id: 'ADVANTAGE', label: 'AgentX Wins' },
                  { id: 'WRONG', label: 'Any Wrong Commit' }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`px-2.5 py-1 rounded-[7px] text-[11px] font-medium whitespace-nowrap transition-colors ${
                    filter === f.id
                      ? 'bg-[#151D28] text-[#49D5E6]'
                      : 'text-[#9FB0C6] hover:text-[#EDF3FC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech uppercase text-[10.5px]">
                  <th className="py-2.5 pr-3 font-medium">ID</th>
                  <th className="py-2.5 pr-3 font-medium">Prompt & Category</th>
                  <th className="py-2.5 pr-3 font-medium">AgentX Outcome</th>
                  <th className="py-2.5 pr-3 font-medium">Baseline</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Commit Token</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Searches (AX/Base)</th>
                  <th className="py-2.5 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202A38]">
                {filteredCases.map((c) => (
                  <tr key={c.caseId} className="hover:bg-[#151D28]/60 transition-colors">
                    <td className="py-3 pr-3 font-mono-tech text-[#6F8098] whitespace-nowrap">
                      {c.caseId}
                    </td>
                    <td className="py-3 pr-3 max-w-[320px]">
                      <div className="text-[#EDF3FC] font-mono-tech text-[11.5px] truncate">
                        "{c.prompt}"
                      </div>
                      <div className="text-[11px] text-[#6F8098] mt-0.5">
                        {c.category} · {c.suite}
                      </div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`font-mono-tech font-medium ${
                          c.agentxCorrect
                            ? 'text-[#36C994]'
                            : c.agentxWrongCommit
                              ? 'text-[#F16D78]'
                              : 'text-[#E8B45A]'
                        }`}
                      >
                        {c.agentxCorrect ? 'PASS' : c.agentxWrongCommit ? 'WRONG COMMIT' : 'ABSTAIN'}
                      </span>
                      <div className="text-[11px] text-[#9FB0C6] truncate max-w-[190px]">
                        {c.agentxCommittedName ?? 'Safe WAIT'}
                      </div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`font-mono-tech font-medium ${
                          c.baselineCorrect
                            ? 'text-[#9FB0C6]'
                            : c.baselineWrongCommit
                              ? 'text-[#F16D78]'
                              : 'text-[#E8B45A]'
                        }`}
                      >
                        {c.baselineCorrect ? 'PASS' : c.baselineWrongCommit ? 'WRONG' : 'MISS'}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#EDF3FC] whitespace-nowrap">
                      {c.agentxCommitToken !== null
                        ? `${c.agentxCommitToken + 1}/${c.totalTokens}`
                        : 'WAIT'}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono-tech tabular-nums text-[#9FB0C6] whitespace-nowrap">
                      <span className="text-[#49D5E6]">{c.agentxSearches}</span> / {c.baselineSearches}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onLoadInSimulator(c.prompt)}
                        className="px-3 py-1.5 rounded-[8px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/70 text-[11px] font-medium text-[#EDF3FC] transition-colors"
                      >
                        Simulate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  );
};
