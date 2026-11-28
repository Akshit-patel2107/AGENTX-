import React from 'react';
import { ChevronRight } from 'lucide-react';
import { DecisionAction, StreamStepResult } from '../engine/types';

export interface IntelligenceFlowProps {
  step: StreamStepResult | null;
  totalCatalogueCount: number;
  compact?: boolean;
  onStageClick?: (stage: 'stream' | 'intent' | 'candidates' | 'search' | 'decision') => void;
}

const STAGE_ORDER: Array<'stream' | 'intent' | 'candidates' | 'search' | 'decision'> = [
  'stream',
  'intent',
  'candidates',
  'search',
  'decision'
];

export const IntelligenceFlow: React.FC<IntelligenceFlowProps> = ({
  step,
  totalCatalogueCount,
  compact = false,
  onStageClick
}) => {
  const activeStage = step?.activeFlowStage ?? 'stream';
  const activeIdx = STAGE_ORDER.indexOf(activeStage);

  const confirmedSlotsCount = step
    ? Object.values(step.slots).filter((s) => s.value !== null).length
    : 0;

  const decisionColor = (d?: DecisionAction) => {
    if (d === 'COMMIT') return 'text-[#36C994]';
    if (d === 'SEARCH') return 'text-[#49D5E6]';
    return 'text-[#E8B45A]';
  };

  const stages: Array<{
    id: 'stream' | 'intent' | 'candidates' | 'search' | 'decision';
    index: string;
    label: string;
    metric: string;
    subtext: string;
    accentOverride?: string;
  }> = [
    {
      id: 'stream',
      index: '01',
      label: 'Shopper Stream',
      metric: step
        ? `Token ${String(step.tokenIndex + 1).padStart(2, '0')}/${String(step.totalTokens).padStart(2, '0')}`
        : 'Ready',
      subtext: step ? `"${step.token}"` : 'Awaiting live token stream'
    },
    {
      id: 'intent',
      index: '02',
      label: 'Intent Interpreter',
      metric: step
        ? `${confirmedSlotsCount} slot${confirmedSlotsCount === 1 ? '' : 's'} active`
        : '6 slots idle',
      subtext: step?.correctionDetected
        ? 'Correction detected'
        : step
          ? `${step.parseLatencyMs.toFixed(2)} ms parse`
          : 'Incremental slot extractor',
      accentOverride: step?.correctionDetected ? 'text-[#E8B45A]' : undefined
    },
    {
      id: 'candidates',
      index: '03',
      label: 'Candidate Space',
      metric: step
        ? `${step.candidateCount} / ${step.totalCatalogueCount}`
        : `${totalCatalogueCount} products`,
      subtext: step?.candidateSpaceRebuilt
        ? 'Rebuilt on override'
        : step
          ? `${step.eliminatedPct}% narrowed`
          : 'Indexed product catalogue',
      accentOverride: step?.candidateSpaceRebuilt ? 'text-[#E8B45A]' : undefined
    },
    {
      id: 'search',
      index: '04',
      label: 'Search Policy',
      metric: step
        ? step.searchDecision.executed
          ? 'Search Executed'
          : step.searchDecision.cacheHit
            ? 'Cache Hit'
            : 'Search Skipped'
        : 'Policy Standby',
      subtext: step
        ? `Budget ${step.searchDecision.budgetUsed}/${step.searchDecision.budgetMax} · Δ${Math.round(step.searchDecision.informationGain * 100)}%`
        : 'Information-gain gating'
    },
    {
      id: 'decision',
      index: '05',
      label: 'Decision Gate',
      metric: step ? step.decision : 'Standby',
      subtext: step
        ? `${(step.confidence * 100).toFixed(0)}% calibrated confidence`
        : '6 safety guardrails armed',
      accentOverride: step ? decisionColor(step.decision) : undefined
    }
  ];

  return (
    <div
      className={`rounded-[14px] border border-[#202A38]/80 bg-[#0B0F15]/70 ${compact ? 'p-3.5' : 'p-4'}`}
      aria-label="AgentX Intelligence Flow Pipeline"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-semibold text-[#EDF3FC] whitespace-nowrap">
            Anticipatory Pipeline
          </span>
          <span className="hidden sm:inline text-[#35465B]" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-[12.5px] text-[#8A9CB4] truncate">
            {step
              ? `Stage ${activeIdx + 1} of 5 active`
              : 'Real-time 5-stage decision flow'}
          </span>
        </div>
        {step && (
          <span className="text-[12px] font-mono-tech text-[#A9BAD0] tabular-nums whitespace-nowrap">
            Confidence {(step.confidence * 100).toFixed(1)}% · Risk {(step.riskScore * 100).toFixed(0)}%
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 items-stretch">
        {stages.map((st, idx) => {
          const isCurrent = step !== null && st.id === activeStage;
          const isCompleted = step !== null && idx < activeIdx;
          const isCommitted = step !== null && st.id === 'decision' && step.decision === 'COMMIT';

          const surfaceClass = isCommitted
            ? 'border-[#36C994]/55 bg-[#36C994]/[0.07]'
            : isCurrent
              ? 'border-[#49D5E6]/60 bg-[#153740]/35'
              : isCompleted
                ? 'border-[#283445] bg-[#111720]'
                : 'border-[#202A38] bg-[#111720]/70';

          return (
            <div key={st.id} className="relative flex items-stretch">
              <button
                type="button"
                onClick={() => onStageClick?.(st.id)}
                className={`w-full text-left rounded-[12px] border transition-colors duration-150 ${
                  compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
                } ${surfaceClass} hover:border-[#3A4C63]`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11.5px] font-mono-tech text-[#8496AE]">{st.index}</span>
                  <span
                    className={`text-[11px] font-mono-tech ${
                      isCommitted
                        ? 'text-[#36C994]'
                        : isCurrent
                          ? 'text-[#49D5E6]'
                          : isCompleted
                            ? 'text-[#A9BAD0]'
                            : 'text-[#6F829B]'
                    }`}
                  >
                    {isCommitted ? 'Committed' : isCurrent ? 'Active' : isCompleted ? 'Done' : 'Ready'}
                  </span>
                </div>
                <div className="text-[13px] font-medium text-[#EDF3FC] truncate">{st.label}</div>
                <div
                  className={`mt-1.5 text-[14px] font-mono-tech font-medium truncate tabular-nums ${
                    st.accentOverride ?? (isCurrent ? 'text-[#8BE7F1]' : 'text-[#EDF3FC]')
                  }`}
                >
                  {st.metric}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#8A9CB4] truncate">{st.subtext}</div>
              </button>

              {idx < stages.length - 1 && (
                <div
                  className="hidden xl:flex items-center justify-center -mx-1.5 z-10 pointer-events-none"
                  aria-hidden="true"
                >
                  <ChevronRight
                    className={`w-3.5 h-3.5 ${
                      step && idx < activeIdx
                        ? 'text-[#49D5E6]'
                        : step && idx === activeIdx
                          ? 'text-[#49D5E6]/75'
                          : 'text-[#35465B]'
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
