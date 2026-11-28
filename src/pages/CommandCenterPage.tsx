import React, { useMemo, useState } from 'react';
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
import { ArrowRight, BarChart3, Play, Radar, Search } from 'lucide-react';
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

const QUICK_START_PROMPTS = [
  {
    label: 'Black running shoes size 9 under ₹2,000',
    hint: 'Progressive narrowing'
  },
  {
    label: 'Sony black wireless headphones with anc under 7500',
    hint: 'Multi-attribute electronics'
  },
  {
    label: 'I want black running shoes size 9 under 2000 actually white shoes from Adidas',
    hint: 'Mid-stream correction'
  }
];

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
  const [heroQuery, setHeroQuery] = useState('');
  const evaluated = latestBenchmark !== null;
  const ax = latestBenchmark?.agentx;
  const base = latestBenchmark?.baseline;

  const formatDelta = (diff: number, suffix: string) => {
    const rounded = Math.round(diff * 10) / 10;
    return `${rounded >= 0 ? '+' : ''}${rounded}${suffix} vs base`;
  };

  const handleStartFromHero = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = heroQuery.trim();
    if (trimmed) {
      onLoadInSimulator(trimmed);
    } else {
      onNavigate('live-simulator');
    }
  };

  // Real sparkline series derived strictly from evaluated benchmark cases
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

  // Real recent decisions table rows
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

  const activeSlotsList = useMemo(() => {
    if (!activeStep) return [];
    return Object.values(activeStep.slots).filter((s) => s.value !== null);
  }, [activeStep]);

  const hasAnalyticsData =
    evaluated || recentEvents.length > 0 || decisionDistribution !== null || recentDecisionRows.length > 0;

  const eventTone = (sev?: TimelineEvent['severity']) => {
    if (sev === 'success') return 'text-[#36C994]';
    if (sev === 'cyan') return 'text-[#49D5E6]';
    if (sev === 'warning') return 'text-[#E8B45A]';
    if (sev === 'error') return 'text-[#F16D78]';
    return 'text-[#A9BAD0]';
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
    <div className="space-y-8 animate-panel-enter">
      {/* PRIORITY A — Intelligence-First Anticipatory Entry Point */}
      <section className="rounded-[18px] border border-[#202A38] ax-hero-atmosphere p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-[12px] font-medium text-[#49D5E6]">
              Anticipatory Commerce Intelligence
            </div>
            <h1
              className={`mt-2 font-semibold tracking-[-0.025em] text-[#EDF3FC] [text-wrap:balance] ${
                judgeMode ? 'text-3xl lg:text-[36px]' : 'text-2xl lg:text-[32px]'
              } leading-tight`}
            >
              What are you looking for?
            </h1>
            <p className="mt-2.5 text-[14.5px] text-[#A9BAD0] leading-relaxed max-w-xl">
              Start with whatever you have in mind. AgentX interprets evolving intent word by word,
              narrows the {totalCatalogueCount}-product catalogue live, and commits only when every
              safety check passes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('live-simulator')}
              className="px-4 py-2.5 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Radar className="w-4 h-4" />
              <span>{activeStep ? 'Continue Live Simulation' : 'Launch Live Simulation'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('benchmark-arena')}
              className="px-4 py-2.5 rounded-[10px] bg-[#151D28] border border-[#283445] text-[#EDF3FC] text-xs font-medium hover:border-[#3A4C63] hover:bg-[#192331] transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4 text-[#8C7BFF]" />
              <span>View Benchmark Results</span>
            </button>
          </div>
        </div>

        {/* Direct Interactive Shopping Entry Bar */}
        <form onSubmit={handleStartFromHero} className="mt-6">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#8496AE] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Try: Black running shoes size 9 under ₹2,000"
                aria-label="Enter a shopping request to start anticipatory discovery"
                className="w-full h-11 pl-10 pr-4 rounded-[11px] border border-[#283445] bg-[#0B0F15] text-[13.5px] text-[#EDF3FC] placeholder:text-[#60728A] focus:border-[#49D5E6] focus:outline-none transition-colors"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-[11px] bg-[#151D28] border border-[#49D5E6]/50 text-[#8BE7F1] hover:bg-[#153740]/60 hover:border-[#49D5E6] text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Start Anticipating</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Clickable Real Example Prompts */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px]">
            <span className="text-[#8496AE] shrink-0">Try an example:</span>
            {QUICK_START_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onLoadInSimulator(item.label)}
                className="text-left text-[#A9BAD0] hover:text-[#49D5E6] transition-colors underline decoration-[#283445] underline-offset-4 hover:decoration-[#49D5E6]"
              >
                "{item.label}"
              </button>
            ))}
          </div>
        </form>

        {/* Connected Active Session Continuity Strip (shown whenever a live query is in progress) */}
        {activeStep && (
          <div className="mt-6 pt-5 border-t border-[#202A38] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[12px] text-[#8496AE]">
                Active shopping session · Token {activeStep.tokenIndex + 1}/{activeStep.totalTokens}
              </div>
              <div className="mt-1 text-[14px] font-mono-tech text-[#EDF3FC] truncate">
                "{activeStep.receivedTokens.join(' ')}"
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-[#A9BAD0]">
                <span>
                  {activeSlotsList.length > 0
                    ? activeSlotsList.map((s) => `${s.label}: ${s.value}`).join(' · ')
                    : 'Gathering constraints'}
                </span>
                <span className="text-[#35465B]" aria-hidden="true">·</span>
                <span className="font-mono-tech tabular-nums">
                  {activeStep.candidateCount}/{activeStep.totalCatalogueCount} eligible
                </span>
                <span className="text-[#35465B]" aria-hidden="true">·</span>
                <span className={`font-mono-tech font-semibold ${actionTone(activeStep.decision)}`}>
                  {activeStep.decision}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('live-simulator')}
              className="px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] flex items-center gap-1.5 whitespace-nowrap self-start md:self-center transition-colors"
            >
              <span>Inspect Live Stream</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#49D5E6]" />
            </button>
          </div>
        )}

        {/* 5-Stage Signature Anticipatory Pipeline */}
        <div className="mt-6">
          <IntelligenceFlow
            step={activeStep}
            totalCatalogueCount={totalCatalogueCount}
            onStageClick={() => onNavigate('live-simulator')}
          />
        </div>
      </section>

      {/* PRIORITY B — Verified Benchmark Metrics (Restrained when unevaluated, Full Grid once verified) */}
      <section aria-label="Evaluation Key Performance Indicators">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <h2 className="text-[16px] font-semibold text-[#EDF3FC] tracking-[-0.012em]">
              Verified Intelligence Metrics
            </h2>
            <span className="text-[#35465B]" aria-hidden="true">·</span>
            <span className="text-[12.5px] text-[#8A9CB4] font-mono-tech">
              {evaluated
                ? `${latestBenchmark.id} · ${latestBenchmark.datasetSize} benchmark requests · ${ax?.avgLatencyMs.toFixed(2)}ms avg`
                : 'Measured live against the 32-case standard and adversarial suite'}
            </span>
          </div>

          <button
            type="button"
            onClick={onRunEvaluation}
            disabled={isEvaluating}
            className="px-4 py-2 rounded-[10px] border border-[#283445] bg-[#111720] hover:border-[#49D5E6]/70 hover:bg-[#151D28] text-xs font-medium text-[#EDF3FC] transition-colors flex items-center gap-1.5 whitespace-nowrap"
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

        {!evaluated ? (
          <div className="rounded-[16px] border border-[#202A38] bg-[#111720] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="text-[14px] font-medium text-[#EDF3FC]">
                Benchmark metrics compute on demand—never hardcoded
              </div>
              <p className="mt-1 text-[13px] text-[#8A9CB4] leading-relaxed">
                Run the live 32-case evaluation to verify Accuracy, Early Commit Rate, Wrong
                Commits, and Search Efficiency directly against the baseline engine.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onRunEvaluation}
                disabled={isEvaluating}
                className="px-4 py-2.5 rounded-[10px] bg-[#151D28] border border-[#49D5E6]/50 hover:border-[#49D5E6] text-xs font-semibold text-[#8BE7F1] transition-colors whitespace-nowrap"
              >
                {isEvaluating ? 'Running 32 Cases...' : 'Run 32-Case Evaluation'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('robustness-lab')}
                className="px-3.5 py-2.5 rounded-[10px] border border-[#283445] text-xs font-medium text-[#A9BAD0] hover:text-[#EDF3FC] hover:border-[#3A4C63] transition-colors whitespace-nowrap"
              >
                Robustness Lab
              </button>
            </div>
          </div>
        ) : (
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
        )}
      </section>

      {/* PRIORITY C — Supporting Activity & Analytics (Expands cleanly once real stream or benchmark data exists) */}
      {hasAnalyticsData && (
        <section aria-label="Supporting Activity and Analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Panel
              title="Live Intelligence Activity"
              subtitle={
                recentEvents.length > 0
                  ? 'Real-time reasoning events captured from the active simulation stream'
                  : 'Stream a query in the Live Simulator to observe token-by-token events'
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
                <div className="py-10 text-center">
                  <p className="text-[14px] font-medium text-[#EDF3FC]">No active stream telemetry yet</p>
                  <p className="mt-1.5 text-[13px] text-[#8A9CB4] max-w-md mx-auto leading-relaxed">
                    Launch the Live Simulator to watch word-by-word intent extraction, candidate
                    narrowing, search gating, and guardrail checks appear chronologically here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('live-simulator')}
                    className="mt-4 px-4 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] transition-colors"
                  >
                    Start First Stream
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#202A38] max-h-[296px] overflow-y-auto pr-1">
                  {recentEvents.slice(-10).reverse().map((ev) => (
                    <div key={ev.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono-tech text-[11.5px] text-[#8496AE] tabular-nums shrink-0 mt-0.5">
                          {`00:${String(Math.floor(ev.timestampMs / 1000)).padStart(2, '0')}.${String(ev.timestampMs % 1000).padStart(3, '0')}`}
                        </span>
                        <div className="min-w-0">
                          <div className={`font-mono-tech font-medium text-[12.5px] ${eventTone(ev.severity)}`}>
                            {ev.title}
                            {ev.slot && (
                              <span className="text-[#8A9CB4] font-normal"> · {ev.slot}</span>
                            )}
                          </div>
                          <p className="text-[#A9BAD0] mt-0.5 truncate">{ev.description}</p>
                        </div>
                      </div>
                      {ev.latencyMs !== undefined && (
                        <span className="font-mono-tech text-[11.5px] text-[#8496AE] tabular-nums shrink-0">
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
                <div className="py-10 text-center flex-1 flex flex-col items-center justify-center">
                  <p className="text-[14px] font-medium text-[#EDF3FC]">Awaiting decision data</p>
                  <p className="mt-1.5 text-[13px] text-[#8A9CB4] max-w-xs leading-relaxed">
                    Step through a live request or run an evaluation to visualize WAIT, SEARCH, and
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
                      <span className="text-xs text-[#8A9CB4]">Total Decisions</span>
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
                            <span className="font-mono-tech text-[#A9BAD0] tabular-nums">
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
                <div className="py-10 text-center flex-1 flex flex-col items-center justify-center">
                  <p className="text-[14px] font-medium text-[#EDF3FC]">No evaluation history yet</p>
                  <p className="mt-1.5 text-[13px] text-[#8A9CB4] max-w-sm leading-relaxed">
                    Execute a benchmark run to chart verified accuracy and early commit performance.
                  </p>
                  <button
                    type="button"
                    onClick={onRunEvaluation}
                    className="mt-4 px-4 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] transition-colors"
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
                      <XAxis dataKey="label" stroke="#8496AE" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis
                        stroke="#8496AE"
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
                <div className="py-10 text-center flex-1 flex flex-col items-center justify-center">
                  <p className="text-[14px] font-medium text-[#EDF3FC]">No decisions recorded yet</p>
                  <p className="mt-1.5 text-[13px] text-[#8A9CB4] max-w-sm leading-relaxed">
                    Start a stream in the Live Simulator or run the Benchmark Arena to inspect recent
                    commit and wait decisions.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#202A38] text-[#8496AE] font-mono-tech text-[11px]">
                        <th className="py-2.5 pr-3 font-medium">Request</th>
                        <th className="py-2.5 pr-3 font-medium">Action</th>
                        <th className="py-2.5 pr-3 font-medium">Outcome</th>
                        <th className="py-2.5 text-right font-medium">Ref</th>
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
                            <div className="text-[#EDF3FC] font-mono-tech text-[12px] truncate">
                              "{row.request}"
                            </div>
                            <div className="text-[11.5px] text-[#8A9CB4] truncate mt-0.5">
                              {row.reason}
                            </div>
                          </td>
                          <td className={`py-2.5 pr-3 font-mono-tech font-semibold whitespace-nowrap ${actionTone(row.action)}`}>
                            {row.action}
                          </td>
                          <td className="py-2.5 pr-3 text-[#A9BAD0] truncate max-w-[140px]">
                            {row.candidates}
                          </td>
                          <td className="py-2.5 text-right font-mono-tech text-[#8496AE] tabular-nums whitespace-nowrap">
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
        </section>
      )}
    </div>
  );
};
