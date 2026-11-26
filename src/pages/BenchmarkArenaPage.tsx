import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3, CheckCircle2, Play } from 'lucide-react';
import { BenchmarkRunResult } from '../engine/types';
import { EmptyState, Panel } from '../components/UiPrimitives';

interface BenchmarkArenaPageProps {
  benchmark: BenchmarkRunResult | null;
  selectedDataset: 'full' | 'standard' | 'adversarial';
  onSelectDataset: (ds: 'full' | 'standard' | 'adversarial') => void;
  onRunBenchmark: (ds: 'full' | 'standard' | 'adversarial') => void;
  isEvaluating: boolean;
}

export const BenchmarkArenaPage: React.FC<BenchmarkArenaPageProps> = ({
  benchmark,
  selectedDataset,
  onSelectDataset,
  onRunBenchmark,
  isEvaluating
}) => {
  const accuracyBarData = useMemo(() => {
    if (!benchmark) return [];
    return [
      { metric: 'Accuracy (%)', Baseline: benchmark.baseline.accuracyPct, AgentX: benchmark.agentx.accuracyPct },
      { metric: 'Early Commit (%)', Baseline: benchmark.baseline.earlyCommitRatePct, AgentX: benchmark.agentx.earlyCommitRatePct },
      { metric: 'Mean Earliness (%)', Baseline: benchmark.baseline.meanEarlinessPct, AgentX: benchmark.agentx.meanEarlinessPct }
    ];
  }, [benchmark]);

  const safetySearchBarData = useMemo(() => {
    if (!benchmark) return [];
    return [
      { metric: 'Wrong Commits', Baseline: benchmark.baseline.wrongCommits, AgentX: benchmark.agentx.wrongCommits },
      { metric: 'Searches / Req', Baseline: benchmark.baseline.searchesPerRequest, AgentX: benchmark.agentx.searchesPerRequest },
      { metric: 'Wasted / Req', Baseline: benchmark.baseline.wastedSearchesPerRequest, AgentX: benchmark.agentx.wastedSearchesPerRequest }
    ];
  }, [benchmark]);

  const timingDistributionData = useMemo(() => {
    if (!benchmark) return [];
    const buckets = [
      { bucket: 'Early (≤50%)', AgentX: 0, Baseline: 0 },
      { bucket: 'Mid (51–80%)', AgentX: 0, Baseline: 0 },
      { bucket: 'Late (81–99%)', AgentX: 0, Baseline: 0 },
      { bucket: 'Final Token', AgentX: 0, Baseline: 0 },
      { bucket: 'Safe Wait', AgentX: 0, Baseline: 0 }
    ];

    const classify = (tok: number | null, total: number) => {
      if (tok === null) return 4;
      if (tok >= total - 1) return 3;
      const ratio = (tok + 1) / total;
      if (ratio <= 0.5) return 0;
      if (ratio <= 0.8) return 1;
      return 2;
    };

    for (const c of benchmark.cases) {
      buckets[classify(c.agentxCommitToken, c.totalTokens)].AgentX++;
      buckets[classify(c.baselineCommitToken, c.totalTokens)].Baseline++;
    }
    return buckets;
  }, [benchmark]);

  const tradeoffScatterData = useMemo(() => {
    if (!benchmark) return { agentx: [], baseline: [] };
    const byCat = new Map<string, { axAcc: number; baseAcc: number; axEarly: number; baseEarly: number; count: number }>();
    for (const c of benchmark.cases) {
      const cur = byCat.get(c.category) ?? { axAcc: 0, baseAcc: 0, axEarly: 0, baseEarly: 0, count: 0 };
      cur.count++;
      if (c.agentxCorrect) cur.axAcc++;
      if (c.baselineCorrect) cur.baseAcc++;
      cur.axEarly += c.agentxEarlinessPct;
      cur.baseEarly += c.baselineEarlinessPct;
      byCat.set(c.category, cur);
    }

    const agentx: { category: string; earliness: number; accuracy: number }[] = [];
    const baseline: { category: string; earliness: number; accuracy: number }[] = [];
    byCat.forEach((v, cat) => {
      agentx.push({
        category: cat,
        earliness: Math.round((v.axEarly / v.count) * 10) / 10,
        accuracy: Math.round((v.axAcc / v.count) * 1000) / 10
      });
      baseline.push({
        category: cat,
        earliness: Math.round((v.baseEarly / v.count) * 10) / 10,
        accuracy: Math.round((v.baseAcc / v.count) * 1000) / 10
      });
    });
    return { agentx, baseline };
  }, [benchmark]);

  const tooltipStyle = {
    backgroundColor: '#0B0F15',
    border: '1px solid #283445',
    borderRadius: '10px',
    fontSize: '12px',
    color: '#EDF3FC',
    fontFamily: 'IBM Plex Mono, monospace'
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Top Dataset & Execution Bar */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Benchmark Arena
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Measure anticipation performance against the full-request starter-kit baseline on real
            streaming cases.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[#0B0F15] border border-[#202A38]">
            {(
              [
                { id: 'full', label: 'Full Suite (32)' },
                { id: 'standard', label: 'Standard (16)' },
                { id: 'adversarial', label: 'Adversarial (16)' }
              ] as const
            ).map((ds) => (
              <button
                key={ds.id}
                type="button"
                onClick={() => {
                  onSelectDataset(ds.id);
                  if (benchmark) onRunBenchmark(ds.id);
                }}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedDataset === ds.id
                    ? 'bg-[#151D28] text-[#49D5E6]'
                    : 'text-[#9FB0C6] hover:text-[#EDF3FC]'
                }`}
              >
                {ds.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onRunBenchmark(selectedDataset)}
            disabled={isEvaluating}
            className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {isEvaluating
                ? 'Evaluating...'
                : benchmark
                  ? 'Re-Run Benchmark'
                  : 'Run First Evaluation'}
            </span>
          </button>
        </div>
      </div>

      {!benchmark ? (
        <EmptyState
          icon={<BarChart3 className="w-5 h-5 text-[#49D5E6]" />}
          title="No benchmark evaluation yet"
          description="Run an evaluation to compare AgentX against the competition starter-kit baseline and unlock verified accuracy, earliness, wrong-commit, and search-efficiency comparisons."
          actionLabel="Run First Evaluation"
          onAction={() => onRunBenchmark(selectedDataset)}
        />
      ) : (
        <>
          {/* Evaluation Summary Strip */}
          <div className="rounded-[14px] border border-[#202A38] bg-[#111720] px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-xs font-mono-tech">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[#9FB0C6]">
              <span>
                Run <strong className="text-[#EDF3FC] font-medium">{benchmark.id}</strong>
              </span>
              <span>
                Dataset <strong className="text-[#EDF3FC] font-medium">{benchmark.datasetName}</strong>
              </span>
              <span>
                Requests <strong className="text-[#EDF3FC] font-medium tabular-nums">{benchmark.datasetSize}</strong>
              </span>
              <span>
                Policy <strong className="text-[#49D5E6] font-medium">{benchmark.configSnapshot.name}</strong>
              </span>
            </div>
            <div className="text-[#6F8098] tabular-nums">
              {new Date(benchmark.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              })}{' '}
              · {benchmark.totalEvalDurationMs.toFixed(1)}ms runtime
            </div>
          </div>

          {/* Side-by-Side Comparison Cards with Visual Bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              {
                label: 'Accuracy',
                ax: `${benchmark.agentx.accuracyPct.toFixed(1)}%`,
                base: `${benchmark.baseline.accuracyPct.toFixed(1)}%`,
                axPct: benchmark.agentx.accuracyPct,
                basePct: benchmark.baseline.accuracyPct,
                diff: `${benchmark.agentx.accuracyPct - benchmark.baseline.accuracyPct >= 0 ? '+' : ''}${(benchmark.agentx.accuracyPct - benchmark.baseline.accuracyPct).toFixed(1)}pp`,
                tone: 'text-[#36C994]',
                barColor: 'bg-[#36C994]'
              },
              {
                label: 'Wrong Commits',
                ax: `${benchmark.agentx.wrongCommits}`,
                base: `${benchmark.baseline.wrongCommits}`,
                axPct: Math.min(100, (benchmark.agentx.wrongCommits / Math.max(1, benchmark.datasetSize)) * 100),
                basePct: Math.min(100, (benchmark.baseline.wrongCommits / Math.max(1, benchmark.datasetSize)) * 100),
                diff: `${benchmark.agentx.wrongCommits - benchmark.baseline.wrongCommits} delta`,
                tone: benchmark.agentx.wrongCommits === 0 ? 'text-[#36C994]' : 'text-[#F16D78]',
                barColor: benchmark.agentx.wrongCommits === 0 ? 'bg-[#36C994]' : 'bg-[#F16D78]'
              },
              {
                label: 'Early Commit Rate',
                ax: `${benchmark.agentx.earlyCommitRatePct.toFixed(1)}%`,
                base: `${benchmark.baseline.earlyCommitRatePct.toFixed(1)}%`,
                axPct: benchmark.agentx.earlyCommitRatePct,
                basePct: benchmark.baseline.earlyCommitRatePct,
                diff: `${benchmark.agentx.earlyCommitRatePct - benchmark.baseline.earlyCommitRatePct >= 0 ? '+' : ''}${(benchmark.agentx.earlyCommitRatePct - benchmark.baseline.earlyCommitRatePct).toFixed(1)}pp`,
                tone: 'text-[#49D5E6]',
                barColor: 'bg-[#49D5E6]'
              },
              {
                label: 'Searches / Request',
                ax: `${benchmark.agentx.searchesPerRequest.toFixed(2)}`,
                base: `${benchmark.baseline.searchesPerRequest.toFixed(2)}`,
                axPct: Math.min(100, (benchmark.agentx.searchesPerRequest / Math.max(1, benchmark.baseline.searchesPerRequest)) * 100),
                basePct: 100,
                diff: `${(benchmark.agentx.searchesPerRequest - benchmark.baseline.searchesPerRequest).toFixed(2)} calls`,
                tone: 'text-[#49D5E6]',
                barColor: 'bg-[#49D5E6]'
              }
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 hover:border-[#283445] transition-colors"
              >
                <div className="flex items-center justify-between text-xs text-[#9FB0C6]">
                  <span className="font-medium">{card.label}</span>
                  <span className="font-mono-tech text-[#8BE7F1] tabular-nums">{card.diff}</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4 font-mono-tech tabular-nums">
                  <div>
                    <div className="text-[10.5px] uppercase text-[#6F8098]">AgentX</div>
                    <div className={`text-[28px] leading-tight font-semibold ${card.tone}`}>
                      {card.ax}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10.5px] uppercase text-[#6F8098]">Baseline</div>
                    <div className="text-[18px] text-[#9FB0C6]">{card.base}</div>
                  </div>
                </div>
                {/* Compact comparison bars */}
                <div className="mt-3.5 space-y-1.5">
                  <div className="h-1.5 rounded-full bg-[#0B0F15] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${card.barColor}`}
                      style={{ width: `${Math.max(4, card.axPct)}%` }}
                    />
                  </div>
                  <div className="h-1.5 rounded-full bg-[#0B0F15] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#35465B]"
                      style={{ width: `${Math.max(4, card.basePct)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Verified Improvement Summary */}
          <Panel
            title="Verified Findings"
            subtitle={`Measured across ${benchmark.datasetSize} streaming requests in ${benchmark.totalEvalDurationMs.toFixed(1)}ms`}
          >
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {benchmark.improvements.map((line, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-[12px] border border-[#202A38] bg-[#0B0F15] px-4 py-3 text-xs text-[#EDF3FC]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#36C994] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{line}</span>
                </li>
              ))}
            </ul>
          </Panel>

          {/* 4 Analytical Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Panel
              title="Accuracy & Earliness Comparison"
              subtitle="Starter baseline vs AgentX percentage performance"
            >
              <div className="h-[255px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accuracyBarData} barGap={8}>
                    <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="metric" stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6F8098" fontSize={11} domain={[0, 100]} unit="%" tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                    <Bar dataKey="Baseline" fill="#79A8FF" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="AgentX" fill="#49D5E6" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel
              title="Wrong Commits & Search Overhead"
              subtitle="Lower is strictly better — safety violations and query volume"
            >
              <div className="h-[255px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={safetySearchBarData} barGap={8}>
                    <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="metric" stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                    <Bar dataKey="Baseline" fill="#F16D78" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="AgentX" fill="#36C994" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel
              title="Decision Timing Distribution"
              subtitle="Where along the shopper stream commitments occur (request count)"
            >
              <div className="h-[255px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timingDistributionData} barGap={8}>
                    <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="bucket" stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#6F8098" fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                    <Bar dataKey="Baseline" fill="#8C7BFF" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="AgentX" fill="#49D5E6" radius={[5, 5, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel
              title="Accuracy vs Earliness Trade-Off (By Category)"
              subtitle="Upper-right quadrant represents both early and accurate decision-making"
            >
              <div className="h-[255px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid stroke="#202A38" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="earliness"
                      name="Earliness"
                      unit="%"
                      stroke="#6F8098"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      type="number"
                      dataKey="accuracy"
                      name="Accuracy"
                      unit="%"
                      domain={[0, 105]}
                      stroke="#6F8098"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#35465B' }}
                      contentStyle={tooltipStyle}
                    />
                    <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                    <Scatter name="Baseline" data={tradeoffScatterData.baseline} fill="#79A8FF" isAnimationActive={false} />
                    <Scatter name="AgentX" data={tradeoffScatterData.agentx} fill="#36C994" isAnimationActive={false} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          {/* Official vs Internal Scorecard Taxonomy */}
          <Panel
            title="Evaluation Scorecard & Metric Classification"
            subtitle="Distinguishing official competition benchmark metrics from internal engineering diagnostics"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech uppercase text-[10.5px]">
                    <th className="py-2.5 pr-4 font-medium">Metric</th>
                    <th className="py-2.5 pr-4 font-medium">Classification</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Baseline</th>
                    <th className="py-2.5 pr-4 text-right font-medium">AgentX</th>
                    <th className="py-2.5 text-right font-medium">Measured Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202A38] font-mono-tech tabular-nums">
                  {[
                    {
                      name: 'Commitment Accuracy',
                      tier: 'Official Evaluation',
                      base: `${benchmark.baseline.accuracyPct.toFixed(1)}%`,
                      ax: `${benchmark.agentx.accuracyPct.toFixed(1)}%`,
                      delta: `${benchmark.agentx.accuracyPct - benchmark.baseline.accuracyPct >= 0 ? '+' : ''}${(benchmark.agentx.accuracyPct - benchmark.baseline.accuracyPct).toFixed(1)}pp`
                    },
                    {
                      name: 'Wrong Commitments',
                      tier: 'Official Evaluation',
                      base: String(benchmark.baseline.wrongCommits),
                      ax: String(benchmark.agentx.wrongCommits),
                      delta: String(benchmark.agentx.wrongCommits - benchmark.baseline.wrongCommits)
                    },
                    {
                      name: 'Early Commit Rate',
                      tier: 'Official Evaluation',
                      base: `${benchmark.baseline.earlyCommitRatePct.toFixed(1)}%`,
                      ax: `${benchmark.agentx.earlyCommitRatePct.toFixed(1)}%`,
                      delta: `${benchmark.agentx.earlyCommitRatePct - benchmark.baseline.earlyCommitRatePct >= 0 ? '+' : ''}${(benchmark.agentx.earlyCommitRatePct - benchmark.baseline.earlyCommitRatePct).toFixed(1)}pp`
                    },
                    {
                      name: 'Mean Token Earliness',
                      tier: 'Official Evaluation',
                      base: `${benchmark.baseline.meanEarlinessPct.toFixed(1)}%`,
                      ax: `${benchmark.agentx.meanEarlinessPct.toFixed(1)}%`,
                      delta: `${benchmark.agentx.meanEarlinessPct - benchmark.baseline.meanEarlinessPct >= 0 ? '+' : ''}${(benchmark.agentx.meanEarlinessPct - benchmark.baseline.meanEarlinessPct).toFixed(1)}pp`
                    },
                    {
                      name: 'Searches per Request',
                      tier: 'Internal Development',
                      base: benchmark.baseline.searchesPerRequest.toFixed(2),
                      ax: benchmark.agentx.searchesPerRequest.toFixed(2),
                      delta: (benchmark.agentx.searchesPerRequest - benchmark.baseline.searchesPerRequest).toFixed(2)
                    },
                    {
                      name: 'Wasted Searches / Req',
                      tier: 'Internal Development',
                      base: benchmark.baseline.wastedSearchesPerRequest.toFixed(2),
                      ax: benchmark.agentx.wastedSearchesPerRequest.toFixed(2),
                      delta: (benchmark.agentx.wastedSearchesPerRequest - benchmark.baseline.wastedSearchesPerRequest).toFixed(2)
                    },
                    {
                      name: 'Query Cache Hit Rate',
                      tier: 'Experimental',
                      base: '0.0%',
                      ax: `${benchmark.agentx.cacheHitRatePct.toFixed(1)}%`,
                      delta: `+${benchmark.agentx.cacheHitRatePct.toFixed(1)}pp`
                    },
                    {
                      name: 'Avg Processing Latency',
                      tier: 'Internal Development',
                      base: `${benchmark.baseline.avgLatencyMs.toFixed(2)}ms`,
                      ax: `${benchmark.agentx.avgLatencyMs.toFixed(2)}ms`,
                      delta: `${(benchmark.agentx.avgLatencyMs - benchmark.baseline.avgLatencyMs).toFixed(2)}ms`
                    }
                  ].map((row) => (
                    <tr key={row.name} className="hover:bg-[#151D28]/60 transition-colors">
                      <td className="py-3 pr-4 font-sans font-medium text-[#EDF3FC]">{row.name}</td>
                      <td className="py-3 pr-4 text-[#9FB0C6] font-sans">{row.tier}</td>
                      <td className="py-3 pr-4 text-right text-[#9FB0C6]">{row.base}</td>
                      <td className="py-3 pr-4 text-right text-[#EDF3FC] font-medium">{row.ax}</td>
                      <td className="py-3 text-right text-[#49D5E6]">{row.delta}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
};
