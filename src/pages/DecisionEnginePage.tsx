import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowDown, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { AgentConfig, NavigationPageId, StreamStepResult } from '../engine/types';
import { Panel } from '../components/UiPrimitives';

interface DecisionEnginePageProps {
  steps: StreamStepResult[];
  activeStepIdx: number;
  config: AgentConfig;
  onNavigate: (page: NavigationPageId) => void;
}

export const DecisionEnginePage: React.FC<DecisionEnginePageProps> = ({
  steps,
  activeStepIdx,
  config,
  onNavigate
}) => {
  const activeStep =
    activeStepIdx >= 0 && activeStepIdx < steps.length
      ? steps[activeStepIdx]
      : steps[steps.length - 1] ?? null;

  const trajectoryData = steps.map((s) => ({
    token: `T${s.tokenIndex + 1} (${s.token})`,
    short: `T${s.tokenIndex + 1}`,
    confidence: Math.round(s.confidence * 1000) / 10,
    risk: Math.round(s.riskScore * 1000) / 10,
    candidates: s.candidateCount
  }));

  const parsedSlots = activeStep
    ? Object.values(activeStep.slots).filter((s) => s.value !== null)
    : [];

  const flowNodes = [
    {
      id: 'input',
      stage: 'Input',
      detail: activeStep
        ? `Token ${activeStep.tokenIndex + 1}/${activeStep.totalTokens}: "${activeStep.token}"`
        : 'Awaiting token stream',
      active: activeStep?.activeFlowStage === 'stream'
    },
    {
      id: 'intent',
      stage: 'Intent Extraction',
      detail:
        parsedSlots.length > 0
          ? parsedSlots.map((s) => `${s.label}: ${s.value}`).join(' · ')
          : 'No constraints confirmed yet',
      active: activeStep?.activeFlowStage === 'intent'
    },
    {
      id: 'candidates',
      stage: 'Candidate Filtering',
      detail: activeStep
        ? `${activeStep.candidateCount} of ${activeStep.totalCatalogueCount} products eligible (${activeStep.eliminatedPct}% narrowed)`
        : 'Full indexed catalogue ready',
      active: activeStep?.activeFlowStage === 'candidates'
    },
    {
      id: 'search',
      stage: 'Search Policy',
      detail: activeStep
        ? `${activeStep.searchDecision.executed ? 'Executed' : activeStep.searchDecision.cacheHit ? 'Cache Hit' : 'Skipped'} · Budget ${activeStep.searchDecision.budgetUsed}/${activeStep.searchDecision.budgetMax}`
        : `Max ${config.maxSearchesPerRequest} searches · Floor ${Math.round(config.searchInfoGainThreshold * 100)}% gain`,
      active: activeStep?.activeFlowStage === 'search'
    },
    {
      id: 'gate',
      stage: 'Decision Gate',
      detail: activeStep
        ? `${activeStep.guardChecks.filter((g) => g.passed).length}/${activeStep.guardChecks.length} safety guardrails passing · ${(activeStep.confidence * 100).toFixed(1)}% confidence`
        : `Floor ${Math.round(config.commitConfidenceThreshold * 100)}% · Lockout ${config.correctionLockoutTokens} token(s)`,
      active: activeStep?.activeFlowStage === 'decision'
    },
    {
      id: 'output',
      stage: activeStep ? `Output · ${activeStep.decision}` : 'Output · WAIT / SEARCH / COMMIT',
      detail: activeStep?.decisionReason ?? 'Policy ready for streaming evaluation',
      active: Boolean(activeStep),
      decision: activeStep?.decision
    }
  ];

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Page Header */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Decision Engine
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-1">
            Inspect the connected 6-stage anticipatory pipeline, calibrated confidence curve, and
            6-point commit safety guardrails.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('agent-configuration')}
          className="px-4 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] whitespace-nowrap transition-colors"
        >
          Tune Decision Policy
        </button>
      </div>

      {/* Connected 6-Stage Flow Visualization + Autonomous State Machine */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Panel
          title="Decision Architecture Flow"
          subtitle="Live execution path with active system state"
          className="xl:col-span-5"
        >
          <div className="space-y-1.5">
            {flowNodes.map((node, idx) => {
              const isCommit = node.decision === 'COMMIT';
              const isSearch = node.decision === 'SEARCH';
              const isWait = node.decision === 'WAIT';
              const nodeStyle = isCommit
                ? 'border-[#36C994]/60 bg-[#36C994]/[0.07]'
                : isSearch
                  ? 'border-[#49D5E6]/60 bg-[#153740]/35'
                  : isWait
                    ? 'border-[#E8B45A]/55 bg-[#E8B45A]/[0.06]'
                    : node.active
                      ? 'border-[#49D5E6]/50 bg-[#151D28]'
                      : 'border-[#202A38] bg-[#0B0F15]';

              const labelTone = isCommit
                ? 'text-[#36C994]'
                : isSearch || node.active
                  ? 'text-[#49D5E6]'
                  : isWait
                    ? 'text-[#E8B45A]'
                    : 'text-[#9FB0C6]';

              return (
                <div key={node.id}>
                  <div className={`rounded-[12px] border px-3.5 py-2.5 transition-colors ${nodeStyle}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11.5px] font-mono-tech font-semibold uppercase tracking-wider ${labelTone}`}>
                        {node.stage}
                      </span>
                      <span className="text-[10.5px] font-mono-tech text-[#6F8098]">
                        0{idx + 1}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#EDF3FC] leading-relaxed truncate" title={node.detail}>
                      {node.detail}
                    </p>
                  </div>
                  {idx < flowNodes.length - 1 && (
                    <div className="flex justify-center py-0.5" aria-hidden="true">
                      <ArrowDown className="w-3.5 h-3.5 text-[#35465B]" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>

        <div className="xl:col-span-7 space-y-5">
          {/* 3-State Autonomous Policy Cards */}
          <Panel
            title="Decision Policy States"
            subtitle="Active state highlighted directly from the current simulation trace"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
              {[
                {
                  id: 'WAIT',
                  title: 'WAIT',
                  sub: 'Observe & Hold',
                  desc: 'Active when category is unconfirmed, ambiguity cues exist, correction lockout is counting down, or margin is tight.',
                  tone: 'text-[#E8B45A]',
                  activeSurface: 'border-[#E8B45A]/60 ax-decision-wait'
                },
                {
                  id: 'SEARCH',
                  title: 'SEARCH',
                  sub: 'Narrow Space',
                  desc: 'Triggered when newly extracted constraints surpass the information-gain threshold or a correction invalidates filters.',
                  tone: 'text-[#49D5E6]',
                  activeSurface: 'border-[#49D5E6]/60 ax-decision-search'
                },
                {
                  id: 'COMMIT',
                  title: 'COMMIT',
                  sub: 'Authorize Action',
                  desc: `Authorized only after all 6 safety guardrails pass, confidence ≥ ${Math.round(config.commitConfidenceThreshold * 100)}%, and stability ≥ ${config.minStabilityTokens} token(s).`,
                  tone: 'text-[#36C994]',
                  activeSurface: 'border-[#36C994]/60 ax-decision-commit'
                }
              ].map((st) => {
                const isCurrent = activeStep?.decision === st.id;
                return (
                  <div
                    key={st.id}
                    className={`rounded-[12px] border p-4 transition-all duration-150 ${
                      isCurrent ? st.activeSurface : 'border-[#202A38] bg-[#0B0F15]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-mono-tech font-semibold ${st.tone}`}>
                        {st.title}
                      </span>
                      {isCurrent && (
                        <span className="text-[10.5px] font-mono-tech text-[#EDF3FC]">Active</span>
                      )}
                    </div>
                    <div className="text-xs font-medium text-[#EDF3FC] mt-0.5">{st.sub}</div>
                    <p className="mt-2 text-[12px] text-[#9FB0C6] leading-relaxed">{st.desc}</p>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Confidence vs Risk Trajectory */}
          <Panel
            title="Confidence vs Risk Trajectory"
            subtitle={`Commit floor set at ${Math.round(config.commitConfidenceThreshold * 100)}%`}
          >
            {trajectoryData.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#6F8098]">
                Load a scenario in the Live Simulator to chart confidence and risk across tokens.
              </div>
            ) : (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trajectoryData}>
                    <defs>
                      <linearGradient id="ax-conf-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#49D5E6" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#49D5E6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="ax-risk-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E8B45A" stopOpacity={0.14} />
                        <stop offset="95%" stopColor="#E8B45A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#202A38" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="short" stroke="#6F8098" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis
                      stroke="#6F8098"
                      fontSize={11}
                      domain={[0, 100]}
                      unit="%"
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
                    <ReferenceLine
                      y={Math.round(config.commitConfidenceThreshold * 100)}
                      stroke="#36C994"
                      strokeDasharray="4 4"
                      label={{
                        value: `Commit Floor ${Math.round(config.commitConfidenceThreshold * 100)}%`,
                        fill: '#36C994',
                        fontSize: 10,
                        position: 'insideTopRight'
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="confidence"
                      name="Confidence (%)"
                      stroke="#49D5E6"
                      fill="url(#ax-conf-fill)"
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="risk"
                      name="Commit Risk (%)"
                      stroke="#E8B45A"
                      fill="url(#ax-risk-fill)"
                      strokeWidth={1.75}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Live 6-Point Guardrail Evaluation */}
      <Panel
        title="Live Guardrail Evaluation"
        subtitle="Every safety condition verified before authorizing product commitment"
        rightSlot={
          <button
            type="button"
            onClick={() => onNavigate('live-simulator')}
            className="text-xs font-medium text-[#49D5E6] hover:text-[#8BE7F1] flex items-center gap-1 whitespace-nowrap"
          >
            <span>Inspect in Simulator</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
      >
        {!activeStep ? (
          <div className="py-10 text-center text-xs text-[#6F8098]">
            No active simulation trace. Launch the Live Simulator to evaluate safety guardrails.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeStep.guardChecks.map((g) => (
              <div
                key={g.id}
                className="rounded-[12px] border border-[#202A38] bg-[#0B0F15] px-4 py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#EDF3FC] flex items-center gap-2">
                    {g.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#36C994] shrink-0" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-[#E8B45A] shrink-0" />
                    )}
                    <span className="truncate">{g.label}</span>
                  </div>
                  <div className="text-[11.5px] text-[#6F8098] mt-1 leading-relaxed">{g.detail}</div>
                </div>
                <span
                  className={`text-[11px] font-mono-tech font-semibold shrink-0 ${
                    g.passed ? 'text-[#36C994]' : 'text-[#E8B45A]'
                  }`}
                >
                  {g.passed ? 'PASS' : 'HOLD'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
};
