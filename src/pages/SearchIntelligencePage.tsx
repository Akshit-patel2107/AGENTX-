import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowDown, Play, Search } from 'lucide-react';
import { BudgetExperimentPoint, runSearchBudgetSweep } from '../engine/benchmark';
import { AgentConfig, BenchmarkRunResult, StreamStepResult } from '../engine/types';
import { runBackendBudgetSweep } from '../services/api';
import { Panel } from '../components/UiPrimitives';

interface SearchIntelligencePageProps {
  steps: StreamStepResult[];
  activeStepIdx: number;
  config: AgentConfig;
  onUpdateConfig: (next: AgentConfig) => void;
  latestBenchmark: BenchmarkRunResult | null;
  backendConnected: boolean;
}

export const SearchIntelligencePage: React.FC<SearchIntelligencePageProps> = ({
  steps,
  activeStepIdx,
  config,
  onUpdateConfig,
  latestBenchmark,
  backendConnected
}) => {
  const [sweepData, setSweepData] = useState<BudgetExperimentPoint[] | null>(null);
  const [isSweeping, setIsSweeping] = useState(false);

  const visibleSteps = useMemo(() => {
    if (steps.length === 0) return [];
    const end = activeStepIdx >= 0 ? activeStepIdx + 1 : steps.length;
    return steps.slice(0, end);
  }, [steps, activeStepIdx]);

  const activeStep = visibleSteps[visibleSteps.length - 1] ?? null;

  const telemetry = useMemo(() => {
    const executed = visibleSteps.filter((s) => s.searchDecision.executed);
    const skipped = visibleSteps.filter((s) => !s.searchDecision.executed && !s.searchDecision.cacheHit);
    const cacheHits = visibleSteps.filter((s) => s.searchDecision.cacheHit);
    const wasted = executed.filter((s) => s.searchDecision.wasted);
    const avgLatency =
      executed.length > 0
        ? executed.reduce((a, b) => a + b.searchDecision.latencyMs, 0) / executed.length
        : 0;
    const avgInfoGain =
      executed.length > 0
        ? (executed.reduce((a, b) => a + b.searchDecision.informationGain, 0) / executed.length) * 100
        : 0;
    return {
      executedCount: executed.length,
      skippedCount: skipped.length,
      cacheHitsCount: cacheHits.length,
      cacheMissesCount: executed.length,
      wastedCount: wasted.length,
      avgLatencyMs: Math.round(avgLatency * 100) / 100,
      avgInfoGainPct: Math.round(avgInfoGain * 10) / 10,
      resultCount: activeStep?.candidateCount ?? 0
    };
  }, [visibleSteps, activeStep]);

  const handleRunBudgetExperiment = async () => {
    setIsSweeping(true);
    try {
      if (backendConnected) {
        const { points } = await runBackendBudgetSweep(config);
        setSweepData(points);
      } else {
        setSweepData(runSearchBudgetSweep(config));
      }
    } catch {
      setSweepData(runSearchBudgetSweep(config));
    } finally {
      setIsSweeping(false);
    }
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Header */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono-tech uppercase tracking-[0.14em] text-[#49D5E6]">
            Information-Gain Search Policy
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC] mt-1">
            Search Intelligence
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5 max-w-2xl">
            Controls unnecessary catalogue queries by gating every token on candidate information
            gain, query-signature caching, and search budget ceilings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-mono-tech bg-[#0B0F15] border border-[#283445] rounded-[10px] px-3.5 py-2">
          <label htmlFor="search-budget-quick" className="text-[#9FB0C6]">
            Budget Cap:
          </label>
          <input
            id="search-budget-quick"
            type="range"
            min={1}
            max={8}
            value={config.maxSearchesPerRequest}
            onChange={(e) =>
              onUpdateConfig({ ...config, maxSearchesPerRequest: Number(e.target.value) })
            }
            className="w-24 accent-[#49D5E6]"
          />
          <span className="text-[#49D5E6] font-semibold tabular-nums">
            {config.maxSearchesPerRequest}
          </span>
        </div>
      </div>

      {/* Real Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: 'Search Calls', val: String(telemetry.executedCount), tone: 'text-[#49D5E6]' },
          { label: 'Searches Avoided', val: String(telemetry.skippedCount), tone: 'text-[#EDF3FC]' },
          {
            label: 'Budget Used',
            val: `${telemetry.executedCount}/${config.maxSearchesPerRequest}`,
            tone: 'text-[#EDF3FC]'
          },
          { label: 'Cache Hits', val: String(telemetry.cacheHitsCount), tone: 'text-[#36C994]' },
          { label: 'Results Active', val: String(telemetry.resultCount), tone: 'text-[#9FB0C6]' },
          { label: 'Avg Latency', val: `${telemetry.avgLatencyMs.toFixed(2)}ms`, tone: 'text-[#EDF3FC]' },
          { label: 'Avg Info Gain', val: `${telemetry.avgInfoGainPct.toFixed(1)}%`, tone: 'text-[#36C994]' },
          {
            label: 'Wasted Queries',
            val: String(telemetry.wastedCount),
            tone: telemetry.wastedCount === 0 ? 'text-[#36C994]' : 'text-[#F16D78]'
          }
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-[14px] border border-[#202A38] bg-[#111720] p-3.5 hover:border-[#283445] transition-colors"
          >
            <div className="text-[11px] text-[#6F8098] truncate">{m.label}</div>
            <div className={`mt-1.5 text-[20px] font-mono-tech font-semibold tabular-nums ${m.tone}`}>
              {m.val}
            </div>
          </div>
        ))}
      </div>

      {/* Main Split: 5-Stage Search Evaluation Flow + Per-Token Search Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel
          title="Search Policy Gate"
          subtitle="Live execution path for the active stream token"
          className="lg:col-span-5"
        >
          <div className="space-y-1.5">
            {[
              {
                stage: 'REQUEST TOKEN',
                detail: activeStep
                  ? `Token ${activeStep.tokenIndex + 1}: "${activeStep.token}"`
                  : 'Waiting for stream token'
              },
              {
                stage: 'CONSTRAINT SIGNATURE',
                detail: activeStep
                  ? activeStep.searchDecision.querySignature
                  : 'No active constraint signature'
              },
              {
                stage: 'INFORMATION GAIN CHECK',
                detail: activeStep
                  ? `Δ${Math.round(activeStep.searchDecision.informationGain * 100)}% vs ${Math.round(config.searchInfoGainThreshold * 100)}% floor · Budget ${activeStep.searchDecision.budgetUsed}/${activeStep.searchDecision.budgetMax}`
                  : `Info-gain floor: ${Math.round(config.searchInfoGainThreshold * 100)}%`
              },
              {
                stage: activeStep?.searchDecision.executed
                  ? 'SEARCH EXECUTED'
                  : activeStep?.searchDecision.cacheHit
                    ? 'CACHED RESPONSE USED'
                    : activeStep && activeStep.searchDecision.budgetUsed >= activeStep.searchDecision.budgetMax
                      ? 'SEARCH BUDGET REACHED'
                      : 'SEARCH SKIPPED',
                detail:
                  activeStep?.searchDecision.reason ??
                  'Policy evaluates whether querying catalogue narrows candidates meaningfully.',
                highlight: activeStep?.searchDecision.executed
                  ? 'cyan'
                  : activeStep?.searchDecision.cacheHit
                    ? 'green'
                    : 'neutral'
              },
              {
                stage: 'CANDIDATE OUTPUT',
                detail: activeStep
                  ? `${activeStep.searchDecision.candidateCountBefore} → ${activeStep.searchDecision.candidateCountAfter} matching products (${activeStep.searchDecision.latencyMs.toFixed(2)}ms)`
                  : 'Indexed candidates ready'
              }
            ].map((node, idx, arr) => (
              <div key={node.stage}>
                <div
                  className={`rounded-[12px] border p-3.5 transition-colors ${
                    node.highlight === 'cyan'
                      ? 'border-[#49D5E6]/60 bg-[#153740]/35'
                      : node.highlight === 'green'
                        ? 'border-[#36C994]/60 bg-[#36C994]/[0.07]'
                        : 'border-[#202A38] bg-[#0B0F15]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-mono-tech font-semibold ${
                        node.highlight === 'cyan'
                          ? 'text-[#49D5E6]'
                          : node.highlight === 'green'
                            ? 'text-[#36C994]'
                            : 'text-[#9FB0C6]'
                      }`}
                    >
                      {node.stage}
                    </span>
                    {node.highlight === 'cyan' && (
                      <Search className="w-3.5 h-3.5 text-[#49D5E6]" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#EDF3FC] font-mono-tech break-all leading-relaxed">
                    {node.detail}
                  </p>
                </div>
                {idx < arr.length - 1 && (
                  <div className="flex justify-center py-0.5" aria-hidden="true">
                    <ArrowDown className="w-3.5 h-3.5 text-[#35465B]" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Search Activity Timeline"
          subtitle="Token-by-token record of executed, skipped, and cached search policy decisions"
          className="lg:col-span-7"
        >
          {visibleSteps.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6F8098]">
              No search history yet. Stream a request in the Live Simulator to observe search gating.
            </div>
          ) : (
            <div className="divide-y divide-[#202A38] max-h-[410px] overflow-y-auto pr-1">
              {visibleSteps.map((st) => {
                const sd = st.searchDecision;
                const budgetReached =
                  !sd.executed && !sd.cacheHit && sd.budgetUsed >= sd.budgetMax;
                const label = sd.executed
                  ? 'SEARCH EXECUTED'
                  : sd.cacheHit
                    ? 'CACHE HIT'
                    : budgetReached
                      ? 'BUDGET REACHED'
                      : 'SEARCH SKIPPED';
                const color = sd.executed
                  ? 'text-[#49D5E6]'
                  : sd.cacheHit
                    ? 'text-[#36C994]'
                    : budgetReached
                      ? 'text-[#E8B45A]'
                      : 'text-[#6F8098]';
                return (
                  <div key={st.tokenIndex} className="py-3 flex items-start justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono-tech flex-wrap">
                        <span className="text-[#6F8098]">T{String(st.tokenIndex + 1).padStart(2, '0')}</span>
                        <span className="text-[#EDF3FC]">"{st.token}"</span>
                        <span className="text-[#35465B]" aria-hidden="true">·</span>
                        <span className={`font-semibold ${color}`}>{label}</span>
                      </div>
                      <p className="mt-1 text-[#9FB0C6] leading-relaxed">{sd.reason}</p>
                    </div>
                    <div className="text-right font-mono-tech tabular-nums shrink-0 text-[11px] text-[#6F8098]">
                      <div className="text-[#EDF3FC]">
                        {sd.candidateCountBefore} → {sd.candidateCountAfter}
                      </div>
                      <div>Δ{Math.round(sd.informationGain * 100)}% gain</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      {/* Live Search Budget Trade-Off Experiment */}
      <Panel
        title="Search Budget Trade-Off Sweep"
        subtitle="Benchmark AgentX across search budgets 1 through 6 to inspect accuracy vs query volume"
        rightSlot={
          <button
            type="button"
            onClick={handleRunBudgetExperiment}
            disabled={isSweeping}
            className="px-3.5 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {isSweeping
                ? 'Running Sweep...'
                : sweepData
                  ? 'Re-Run Budget Sweep'
                  : 'Run Budget Experiment'}
            </span>
          </button>
        }
      >
        {!sweepData ? (
          <div className="py-10 text-center">
            <p className="text-[13px] text-[#9FB0C6] max-w-lg mx-auto leading-relaxed">
              Run the budget sweep across search caps 1, 2, 3, 4, and 6 using your active parser and
              decision configuration.
            </p>
            {latestBenchmark && (
              <span className="block mt-2 text-xs font-mono-tech text-[#6F8098]">
                Latest benchmark: {latestBenchmark.agentx.searchesPerRequest} avg searches/req at{' '}
                {latestBenchmark.agentx.accuracyPct}% accuracy.
              </span>
            )}
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sweepData}>
                <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="maxBudget"
                  stroke="#6F8098"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `Cap ${v}`}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#49D5E6"
                  fontSize={11}
                  domain={[0, 100]}
                  unit="%"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#8C7BFF"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0F15',
                    border: '1px solid #283445',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#EDF3FC',
                    fontFamily: 'IBM Plex Mono, monospace'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11.5px' }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="accuracyPct"
                  name="Accuracy (%)"
                  stroke="#36C994"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#36C994' }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="earlyCommitRatePct"
                  name="Early Commit Rate (%)"
                  stroke="#49D5E6"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#49D5E6' }}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgSearches"
                  name="Avg Searches / Req"
                  stroke="#8C7BFF"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#8C7BFF' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
    </div>
  );
};
