import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowRight, BarChart3, Play, Radar } from 'lucide-react';
import {
  BenchmarkRunResult,
  ExperimentRecord,
  NavigationPageId,
  StreamStepResult,
  TimelineEvent
} from '../engine/types';
import { IntelligenceFlow } from '../components/IntelligenceFlow';
import { KpiCard, Panel } from '../components/UiPrimitives';

interface CommandCenterPageProps {
  latestBenchmark: BenchmarkRunResult | null;
  activeStep: StreamStepResult | null;
  streamSteps: StreamStepResult[];
  currentStepIdx: number;
  experiments: ExperimentRecord[];
  totalCatalogueCount: number;
  recentEvents: TimelineEvent[];
  onNavigate: (page: NavigationPageId) => void;
  onLoadInSimulator: (prompt: string) => void;
  onRunEvaluation: () => void;
  isEvaluating: boolean;
  judgeMode: boolean;
}

export const CommandCenterPage: React.FC<CommandCenterPageProps> = ({
  latestBenchmark,
  activeStep,
  streamSteps,
  currentStepIdx,
  experiments,
  totalCatalogueCount,
  recentEvents,
  onNavigate,
  onLoadInSimulator,
  onRunEvaluation,
  isEvaluating,
  judgeMode
}) => {
  const evaluated = latestBenchmark !== null;
  const ax = latestBenchmark?.agentx;
  const base = latestBenchmark?.baseline;

  const formatDelta = (diff: number, suffix: string) => {
    const rounded = Math.round(diff * 10) / 10;
    return `${rounded >= 0 ? '+' : ''}${rounded}${suffix} vs base`;
  };

  // Real sparkline series derived strictly from evaluated benchmark cases (chunked rolling accuracy / earliness / efficiency)
  const sparklines = useMemo(() => {
    if (!latestBenchmark || latestBenchmark.cases.length < 4) {
      return { accuracy: undefined, earliness: undefined, efficiency: undefined };
    }
    const cases = latestBenchmark.cases;
    const chunks = 8;
    const size = Math.max(1, Math.floor(cases.length / chunks));
    const accSeries: number[] = [];
    const earlySeries: number[] = [];
    const searchSeries: number[] = [];
    for (let i = 0; i < chunks; i++) {
      const slice = cases.slice(i * size, i === chunks - 1 ? cases.length : (i + 1) * size);
      if (slice.length === 0) continue;
      accSeries.push((slice.filter((c) => c.agentxCorrect).length / slice.length) * 100);
      earlySeries.push(
        (slice.filter((c) => c.agentxCommitToken !== null && c.agentxCommitToken < c.totalTokens - 1).length /
          slice.length) *
          100
      );
      searchSeries.push(slice.reduce((a, b) => a + b.agentxSearches, 0) / slice.length);
    }
    return { accuracy: accSeries, earliness: earlySeries, efficiency: searchSeries };
  }, [latestBenchmark]);

  // Real WAIT / SEARCH / COMMIT distribution from active stream steps or latest benchmark cases
  const decisionDistribution = useMemo(() => {
    const executedStream = currentStepIdx >= 0 ? streamSteps.slice(0, currentStepIdx + 1) : [];
    if (executedStream.length > 0) {
      const wait = executedStream.filter((s) => s.decision === 'WAIT').length;
      const search = executedStream.filter((s) => s.decision === 'SEARCH').length;
      const commit = executedStream.filter((s) => s.decision === 'COMMIT').length;
      return {
        source: `Active stream (${executedStream.length} tokens)`,
        total: executedStream.length,
        data: [
          { name: 'WAIT', value: wait, color: '#E8B45A' },
          { name: 'SEARCH', value: search, color: '#49D5E6' },
          { name: 'COMMIT', value: commit, color: '#36C994' }
        ]
      };
    }

    if (latestBenchmark) {
      const earlyCommit = latestBenchmark.cases.filter(
        (c) => c.agentxCommitToken !== null && c.agentxCommitToken < c.totalTokens - 1
      ).length;
      const finalCommit = latestBenchmark.cases.filter(
        (c) => c.agentxCommitToken !== null && c.agentxCommitToken >= c.totalTokens - 1
      ).length;
      const safeWait = latestBenchmark.cases.filter((c) => c.agentxCommitToken === null).length;
      return {
        source: `Benchmark ${latestBenchmark.id} (${latestBenchmark.datasetSize} cases)`,
        total: latestBenchmark.datasetSize,
        data: [
          { name: 'Early COMMIT', value: earlyCommit, color: '#36C994' },
          { name: 'Final COMMIT', value: finalCommit, color: '#49D5E6' },
          { name: 'Safe WAIT', value: safeWait, color: '#E8B45A' }
        ]
      };
    }

    return null;
  }, [streamSteps, currentStepIdx, latestBenchmark]);

  // Real historical performance trend from evaluated runs in Experiment Vault (or per-suite split if 1 run)
  const trendData = useMemo(() => {
    const evaluatedRuns = experiments
      .filter((e) => e.benchmark !== null)
      .slice()
      .reverse();

    if (evaluatedRuns.length >= 2) {
      return {
        mode: 'runs' as const,
        points: evaluatedRuns.map((e) => ({
          label: e.version,
          accuracy: e.benchmark!.agentx.accuracyPct,
          earliness: e.benchmark!.agentx.earlyCommitRatePct,
          searches: e.benchmark!.agentx.searchesPerRequest
        }))
      };
    }

    if (latestBenchmark) {
      // Group actual evaluated benchmark cases into 4 chronological quartiles to display real benchmark distribution
      const cases = latestBenchmark.cases;
      const buckets = 4;
      const step = Math.max(1, Math.ceil(cases.length / buckets));
      const pts: Array<{ label: string; accuracy: number; earliness: number; searches: number }> = [];
      for (let i = 0; i < buckets; i++) {
        const slice = cases.slice(i * step, (i + 1) * step);
        if (slice.length === 0) continue;
        const acc = Math.round((slice.filter((c) => c.agentxCorrect).length / slice.length) * 1000) / 10;
        const early =
          Math.round(
            (slice.filter((c) => c.agentxCommitToken !== null && c.agentxCommitToken < c.totalTokens - 1).length /
              slice.length) *
              1000
          ) / 10;
        const avgS =
          Math.round((slice.reduce((a, b) => a + b.agentxSearches, 0) / slice.length) * 100) / 100;
        pts.push({
          label: `Batch ${i + 1}`,
          accuracy: acc,
          earliness: early,
          searches: avgS
        });
      }
      return { mode: 'batches' as const, points: pts };
    }

    return null;
  }, [experiments, latestBenchmark]);

  // Real recent decisions table rows (either benchmark case outcomes or active stream token decisions)
  const recentDecisionRows = useMemo(() => {
    if (latestBenchmark) {
      return latestBenchmark.cases.slice(0, 6).map((c) => ({
        id: c.caseId,
        request: c.prompt,
        action: c.agentxCommitToken !== null ? 'COMMIT' : 'WAIT',
        candidates: c.agentxCommittedName ?? 'Abstained safely',
        reason: c.agentxCorrect
          ? c.agentxCommitToken !== null
            ? `Verified at token ${c.agentxCommitToken + 1}/${c.totalTokens} (${c.agentxSearches} searches)`
            : `Safe wait across ${c.totalTokens} ambiguous tokens`
          : 'Safety review flagged',
        meta: `${c.agentxLatencyMs.toFixed(1)}ms`,
        clickable: true
      }));
    }

    const executedStream = currentStepIdx >= 0 ? streamSteps.slice(0, currentStepIdx + 1) : [];
    if (executedStream.length > 0) {
      return executedStream
        .slice(-6)
        .reverse()
        .map((st) => ({
          id: `T${st.tokenIndex + 1}`,
          request: st.receivedTokens.join(' '),
          action: st.decision,
          candidates: `${st.candidateCount} / ${st.totalCatalogueCount}`,
          reason: st.decisionReason,
          meta: `T${String(st.tokenIndex + 1).padStart(2, '0')}`,
          clickable: false
        }));
    }

    return [];
  }, [latestBenchmark, streamSteps, currentStepIdx]);

  const eventTone = (sev?: TimelineEvent['severity']) => {
    if (sev === 'success') return 'text-[#36C994]';
    if (sev === 'cyan') return 'text-[#49D5E6]';
    if (sev === 'warning') return 'text-[#E8B45A]';
    if (sev === 'error') return 'text-[#F16D78]';
    return 'text-[#9FB0C6]';
  };

  const actionTone = (act: string) => {
    if (act === 'COMMIT') return 'text-[#36C994]';
    if (act === 'SEARCH') return 'text-[#49D5E6]';
    return 'text-[#E8B45A]';
  };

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
      {/* Hero Welcome Surface — Immediate 5-second AI intelligence comprehension */}
      <section className="rounded-[18px] border border-[#202A38] ax-hero-atmosphere p-6 lg:p-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-[11px] font-mono-tech uppercase tracking-[0.14em] text-[#49D5E6]">
              Anticipatory Commerce Engine
            </div>
            <h1
              className={`mt-2 font-semibold tracking-[-0.025em] text-[#EDF3FC] [text-wrap:balance] ${
                judgeMode ? 'text-3xl lg:text-[34px]' : 'text-2xl lg:text-[28px]'
              } leading-tight`}
            >
              Intelligence Overview
            </h1>
            <p className="mt-2 text-[14px] text-[#9FB0C6] leading-relaxed max-w-xl">
              Monitor anticipation, decisions, product discovery, and system performance across live
              token streams and verified benchmark suites.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('live-simulator')}
              className="px-4 py-2.5 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Radar className="w-4 h-4" />
              <span>Launch Live Simulation</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('benchmark-arena')}
              className="px-4 py-2.5 rounded-[10px] bg-[#151D28] border border-[#283445] text-[#EDF3FC] text-xs font-medium hover:border-[#35465B] hover:bg-[#192331] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4 text-[#8C7BFF]" />
              <span>View Benchmark Results</span>
            </button>
          </div>
        </div>

        {/* 5-Stage Signature Anticipatory Pipeline */}
        <div className="mt-6">
          <IntelligenceFlow
            step={activeStep}
            totalCatalogueCount={totalCatalogueCount}
            onStageClick={() => onNavigate('live-simulator')}
          />
        </div>
      </section>

      {/* Flagship KPI Row */}
      <section aria-label="Evaluation Key Performance Indicators">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-[15px] font-medium text-[#EDF3FC] tracking-[-0.01em]">
              Verified Intelligence Metrics
            </h2>
            <span className="text-[#35465B]" aria-hidden="true">·</span>
            <span className="text-[12px] text-[#6F8098] font-mono-tech truncate">
              {evaluated
                ? `${latestBenchmark.id} · ${latestBenchmark.datasetSize} benchmark requests · ${ax?.avgLatencyMs.toFixed(2)}ms avg`
                : 'Run evaluation to compute verified metrics'}
            </span>
          </div>

          <button
            type="button"
            onClick={onRunEvaluation}
            disabled={isEvaluating}
            className="px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#111720] hover:border-[#49D5E6]/70 hover:bg-[#151D28] text-xs font-medium text-[#EDF3FC] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 text-[#49D5E6]" />
            <span>
              {isEvaluating
                ? 'Evaluating...'
                : evaluated
                  ? 'Re-Run Evaluation'
                  : 'Run Evaluation'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Accuracy"
            evaluated={evaluated}
            featured
            value={ax ? ax.accuracyPct.toFixed(1) : '—'}
            unit="%"
            delta={ax && base ? formatDelta(ax.accuracyPct - base.accuracyPct, 'pp') : undefined}
            tone={ax && ax.accuracyPct >= 90 ? 'green' : 'default'}
            sparkline={sparklines.accuracy}
            helper="Correct product commitments and safe abstentions on ambiguous queries."
          />
          <KpiCard
            label="Early Commit Rate"
            evaluated={evaluated}
            value={ax ? ax.earlyCommitRatePct.toFixed(1) : '—'}
            unit="%"
            delta={ax && base ? formatDelta(ax.earlyCommitRatePct - base.earlyCommitRatePct, 'pp') : undefined}
            tone="cyan"
            sparkline={sparklines.earliness}
            helper="Requests safely authorized before the shopper finishes typing."
          />
          <KpiCard
            label="Wrong Commits"
            evaluated={evaluated}
            value={ax !== undefined ? String(ax.wrongCommits) : '—'}
            unit={latestBenchmark ? `/ ${latestBenchmark.datasetSize}` : ''}
            delta={ax && base ? `${ax.wrongCommits - base.wrongCommits} vs base` : undefined}
            tone={ax !== undefined ? (ax.wrongCommits === 0 ? 'green' : 'coral') : 'default'}
            helper={
              ax && ax.wrongCommits === 0
                ? 'Zero unsafe or constraint-violating product commitments.'
                : 'Unsafe commitments violating target shopper constraints.'
            }
          />
          <KpiCard
            label="Search Efficiency"
            evaluated={evaluated}
            value={ax ? ax.searchEfficiencyPct.toFixed(1) : '—'}
            unit="%"
            delta={
              ax && base
                ? `${ax.searchesPerRequest.toFixed(2)} vs ${base.searchesPerRequest.toFixed(2)}`
                : undefined
            }
            tone="violet"
            sparkline={sparklines.efficiency}
            helper="Share of executed catalogue queries that meaningfully narrowed candidates."
          />
        </div>
      </section>

      {/* Mid Grid: Live Intelligence Activity (7 cols) + Decision Distribution (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <Panel
          title="Live Intelligence Activity"
          subtitle={
            recentEvents.length > 0
              ? 'Real-time reasoning events captured from the active simulation stream'
              : 'Stream a query in the Live Simulator to observe live AI system events'
          }
          rightSlot={
            <button
              type="button"
              onClick={() => onNavigate('live-simulator')}
              className="text-xs font-medium text-[#49D5E6] hover:text-[#8BE7F1] transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <span>Open Simulator</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          }
          className="lg:col-span-7 flex flex-col"
        >
          {recentEvents.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-[14px] font-medium text-[#EDF3FC]">No active stream telemetry yet</p>
              <p className="mt-1.5 text-[12.5px] text-[#6F8098] max-w-md mx-auto leading-relaxed">
                Launch the Live Simulator to watch word-by-word intent extraction, candidate
                narrowing, search gating, and guardrail checks appear chronologically here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('live-simulator')}
                className="mt-4 px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] transition-colors"
              >
                Start First Stream
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#202A38] max-h-[296px] overflow-y-auto pr-1">
              {recentEvents.slice(-10).reverse().map((ev) => (
                <div key={ev.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono-tech text-[11px] text-[#6F8098] tabular-nums shrink-0 mt-0.5">
                      {`00:${String(Math.floor(ev.timestampMs / 1000)).padStart(2, '0')}.${String(ev.timestampMs % 1000).padStart(3, '0')}`}
                    </span>
                    <div className="min-w-0">
                      <div className={`font-mono-tech font-medium text-[12px] ${eventTone(ev.severity)}`}>
                        {ev.title}
                        {ev.slot && (
                          <span className="text-[#6F8098] font-normal"> · {ev.slot}</span>
                        )}
                      </div>
                      <p className="text-[#9FB0C6] mt-0.5 truncate">{ev.description}</p>
                    </div>
                  </div>
                  {ev.latencyMs !== undefined && (
                    <span className="font-mono-tech text-[11px] text-[#6F8098] tabular-nums shrink-0">
                      {ev.latencyMs.toFixed(2)}ms
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Decision Distribution"
          subtitle={
            decisionDistribution
              ? decisionDistribution.source
              : 'WAIT, SEARCH, and COMMIT breakdown from live or evaluated runs'
          }
          className="lg:col-span-5 flex flex-col"
        >
          {!decisionDistribution ? (
            <div className="py-12 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-[14px] font-medium text-[#EDF3FC]">Awaiting decision data</p>
              <p className="mt-1.5 text-[12.5px] text-[#6F8098] max-w-xs leading-relaxed">
                Run an evaluation or step through a live request to visualize WAIT, SEARCH, and
                COMMIT proportions.
              </p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-5 h-full">
              <div className="w-full sm:w-[190px] h-[190px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={decisionDistribution.data}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                      stroke="#111720"
                      strokeWidth={2}
                      isAnimationActive={false}
                    >
                      {decisionDistribution.data.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="pb-2.5 border-b border-[#202A38] flex items-baseline justify-between">
                  <span className="text-xs text-[#6F8098]">Total Decisions</span>
                  <span className="text-xl font-mono-tech font-semibold text-[#EDF3FC] tabular-nums">
                    {decisionDistribution.total}
                  </span>
                </div>
                {decisionDistribution.data.map((item) => {
                  const pct =
                    decisionDistribution.total > 0
                      ? Math.round((item.value / decisionDistribution.total) * 100)
                      : 0;
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 text-[#EDF3FC] font-medium">
                          <span
                            className="w-2 h-2 rounded-sm shrink-0"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span>{item.name}</span>
                        </span>
                        <span className="font-mono-tech text-[#9FB0C6] tabular-nums">
                          {item.value} · {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#0B0F15] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{ width: `${pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* Bottom Grid: Performance Trend (6 cols) + Recent Decisions (6 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <Panel
          title="Performance Trend"
          subtitle={
            trendData?.mode === 'runs'
              ? 'Accuracy & early commit rate across versioned Experiment Vault runs'
              : trendData?.mode === 'batches'
                ? 'Accuracy & early commit profile across evaluated benchmark quartiles'
                : 'Run evaluations to track accuracy and earliness trends'
          }
          className="lg:col-span-6 flex flex-col"
        >
          {!trendData ? (
            <div className="py-12 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-[14px] font-medium text-[#EDF3FC]">No evaluation history yet</p>
              <p className="mt-1.5 text-[12.5px] text-[#6F8098] max-w-sm leading-relaxed">
                Execute a benchmark run to chart verified accuracy and early commit performance.
              </p>
              <button
                type="button"
                onClick={onRunEvaluation}
                className="mt-4 px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] transition-colors"
              >
                Run Benchmark Now
              </button>
            </div>
          ) : (
            <div className="h-[235px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData.points}>
                  <defs>
                    <linearGradient id="ax-trend-acc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#36C994" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#36C994" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="ax-trend-early" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#49D5E6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#49D5E6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#6F8098"
                    fontSize={11}
                    domain={[0, 100]}
                    unit="%"
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    name="Accuracy (%)"
                    stroke="#36C994"
                    fill="url(#ax-trend-acc)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="earliness"
                    name="Early Commit (%)"
                    stroke="#49D5E6"
                    fill="url(#ax-trend-early)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Recent Decisions"
          subtitle={
            latestBenchmark
              ? 'Click any benchmark request to replay its token stream in the Live Simulator'
              : 'Latest autonomous policy decisions from your active session'
          }
          rightSlot={
            latestBenchmark ? (
              <button
                type="button"
                onClick={() => onNavigate('evaluation-reports')}
                className="text-xs font-medium text-[#49D5E6] hover:text-[#8BE7F1] transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                <span>Full Report</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : undefined
          }
          className="lg:col-span-6 flex flex-col"
        >
          {recentDecisionRows.length === 0 ? (
            <div className="py-12 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-[14px] font-medium text-[#EDF3FC]">No decisions recorded yet</p>
              <p className="mt-1.5 text-[12.5px] text-[#6F8098] max-w-sm leading-relaxed">
                Start a stream in the Live Simulator or run the Benchmark Arena to inspect recent
                commit and wait decisions.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech text-[10.5px] uppercase">
                    <th className="py-2 pr-3 font-medium">Request</th>
                    <th className="py-2 pr-3 font-medium">Action</th>
                    <th className="py-2 pr-3 font-medium">Outcome</th>
                    <th className="py-2 text-right font-medium">Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202A38]">
                  {recentDecisionRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={row.clickable ? () => onLoadInSimulator(row.request) : undefined}
                      className={
                        row.clickable
                          ? 'cursor-pointer hover:bg-[#151D28] transition-colors'
                          : 'hover:bg-[#151D28]/60 transition-colors'
                      }
                    >
                      <td className="py-2.5 pr-3 max-w-[220px]">
                        <div className="text-[#EDF3FC] font-mono-tech text-[11.5px] truncate">
                          "{row.request}"
                        </div>
                        <div className="text-[11px] text-[#6F8098] truncate mt-0.5">
                          {row.reason}
                        </div>
                      </td>
                      <td className={`py-2.5 pr-3 font-mono-tech font-semibold whitespace-nowrap ${actionTone(row.action)}`}>
                        {row.action}
                      </td>
                      <td className="py-2.5 pr-3 text-[#9FB0C6] truncate max-w-[140px]">
                        {row.candidates}
                      </td>
                      <td className="py-2.5 text-right font-mono-tech text-[#6F8098] tabular-nums whitespace-nowrap">
                        {row.meta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
