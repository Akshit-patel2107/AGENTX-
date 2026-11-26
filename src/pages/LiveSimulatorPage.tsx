import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wand2
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../engine/agent';
import {
  BenchmarkRunResult,
  ConstraintSlotState,
  NavigationPageId,
  SlotKey,
  StreamStepResult,
  TimelineEventCategory
} from '../engine/types';
import { IntelligenceFlow } from '../components/IntelligenceFlow';
import { Panel, ResilientProductImage } from '../components/UiPrimitives';

interface LiveSimulatorPageProps {
  promptText: string;
  onChangePromptText: (text: string) => void;
  steps: StreamStepResult[];
  currentStepIdx: number;
  onSelectStepIdx: (idx: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onReplay: () => void;
  speedMs: number;
  onChangeSpeedMs: (ms: number) => void;
  onInjectCorrection: (snippet: string) => void;
  totalCatalogueCount: number;
  judgeMode: boolean;
  latestBenchmark: BenchmarkRunResult | null;
  onNavigate: (page: NavigationPageId) => void;
}

const SLOT_ORDER: SlotKey[] = ['category', 'colour', 'size', 'budget', 'brand', 'other'];

export const LiveSimulatorPage: React.FC<LiveSimulatorPageProps> = ({
  promptText,
  onChangePromptText,
  steps,
  currentStepIdx,
  onSelectStepIdx,
  isPlaying,
  onTogglePlay,
  onReset,
  onReplay,
  speedMs,
  onChangeSpeedMs,
  onInjectCorrection,
  totalCatalogueCount,
  judgeMode,
  latestBenchmark,
  onNavigate
}) => {
  const [customDraft, setCustomDraft] = useState(promptText);
  const [timelineFilter, setTimelineFilter] = useState<'ALL' | TimelineEventCategory>('ALL');
  const [autoScrollTimeline, setAutoScrollTimeline] = useState(true);
  const [copiedExport, setCopiedExport] = useState(false);
  const [correctionInput, setCorrectionInput] = useState('actually white from Adidas');
  const timelineRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCustomDraft(promptText);
  }, [promptText]);

  const activeStep: StreamStepResult | null =
    currentStepIdx >= 0 && currentStepIdx < steps.length ? steps[currentStepIdx] : null;

  const filteredEvents = useMemo(() => {
    if (!activeStep) return [];
    if (timelineFilter === 'ALL') return activeStep.events;
    return activeStep.events.filter((e) => e.category === timelineFilter);
  }, [activeStep, timelineFilter]);

  useEffect(() => {
    if (autoScrollTimeline && timelineRef.current) {
      timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    }
  }, [filteredEvents.length, autoScrollTimeline]);

  const handleApplyStream = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customDraft.trim();
    if (!trimmed) return;
    onChangePromptText(trimmed);
  };

  const handleExportTrace = () => {
    if (!activeStep) return;
    const payload = JSON.stringify(
      {
        prompt: promptText,
        tokenIndex: activeStep.tokenIndex,
        totalTokens: activeStep.totalTokens,
        decision: activeStep.decision,
        confidence: activeStep.confidence,
        slots: activeStep.slots,
        events: activeStep.events
      },
      null,
      2
    );
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    setCopiedExport(true);
    setTimeout(() => setCopiedExport(false), 1800);
  };

  const slotStatusMeta = (slot: ConstraintSlotState) => {
    switch (slot.status) {
      case 'updated':
        return { label: 'Corrected', color: 'text-[#E8B45A]' };
      case 'confirmed':
        return { label: 'Confirmed', color: 'text-[#36C994]' };
      case 'detected':
        return { label: 'Inferred', color: 'text-[#49D5E6]' };
      case 'conflicting':
        return { label: 'Conflict', color: 'text-[#F16D78]' };
      case 'removed':
        return { label: 'Removed', color: 'text-[#F16D78]' };
      default:
        return { label: 'Missing', color: 'text-[#495668]' };
    }
  };

  const decisionStyle = (decision?: string) => {
    if (decision === 'COMMIT') {
      return {
        surface: 'border-[#36C994]/60 ax-decision-commit',
        text: 'text-[#36C994]',
        subtitle: 'Safe commitment authorized'
      };
    }
    if (decision === 'SEARCH') {
      return {
        surface: 'border-[#49D5E6]/60 ax-decision-search',
        text: 'text-[#49D5E6]',
        subtitle: 'Catalogue discovery triggered'
      };
    }
    return {
      surface: 'border-[#E8B45A]/50 ax-decision-wait',
      text: 'text-[#E8B45A]',
      subtitle: 'Observing & gathering intent'
    };
  };

  const dStyle = decisionStyle(activeStep?.decision);

  const judgeStageIndex = !activeStep
    ? 0
    : activeStep.decision === 'COMMIT'
      ? 7
      : activeStep.correctionDetected
        ? 5
        : activeStep.searchDecision.executed
          ? 4
          : activeStep.candidateCount < totalCatalogueCount
            ? 3
            : activeStep.tokenIndex > 0
              ? 2
              : 1;

  const judgeSteps = [
    '1. Load Scenario',
    '2. Stream Tokens',
    '3. Extract Slots',
    '4. Narrow Space',
    '5. Gate Search',
    '6. Inject Correction',
    '7. Recover State',
    '8. Safe Commit',
    '9. Benchmark Proof'
  ];

  const remainingRatio = activeStep
    ? Math.max(2, Math.round((activeStep.candidateCount / Math.max(1, activeStep.totalCatalogueCount)) * 100))
    : 100;

  return (
    <div className="space-y-5 animate-panel-enter">
      {/* Judge Mode Guided Presentation Bar */}
      {judgeMode && (
        <section className="rounded-[16px] border border-[#49D5E6]/35 ax-hero-atmosphere p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div>
              <div className="text-[11px] font-mono-tech uppercase tracking-[0.14em] text-[#49D5E6]">
                Judge Mode · Guided Demonstration
              </div>
              <p className="text-[13px] text-[#9FB0C6] mt-0.5">
                Step through deterministic streaming intent, correction recovery, safe commit, and
                verified benchmark evidence.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const recovery = PRESET_SCENARIOS.find((p) => p.id === 'colour-correction');
                  if (recovery) onChangePromptText(recovery.prompt);
                }}
                className="px-3.5 py-2 rounded-[10px] bg-[#151D28] border border-[#283445] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] whitespace-nowrap transition-colors"
              >
                Load Correction Demo
              </button>
              <button
                type="button"
                onClick={onReplay}
                className="px-3.5 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] whitespace-nowrap transition-colors"
              >
                Replay Demo
              </button>
              <button
                type="button"
                onClick={() => onNavigate('benchmark-arena')}
                className="px-3.5 py-2 rounded-[10px] bg-[#151D28] border border-[#283445] hover:border-[#8C7BFF]/70 text-xs font-medium text-[#EDF3FC] whitespace-nowrap transition-colors"
              >
                {latestBenchmark
                  ? `Benchmark (${latestBenchmark.agentx.accuracyPct}% · ${latestBenchmark.agentx.wrongCommits} Wrong)`
                  : 'Benchmark Proof'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
            {judgeSteps.map((label, idx) => {
              const active = idx === judgeStageIndex;
              const done = idx < judgeStageIndex;
              return (
                <div
                  key={label}
                  className={`px-2.5 py-1.5 rounded-[8px] text-[11px] font-mono-tech truncate border ${
                    active
                      ? 'border-[#49D5E6]/70 bg-[#153740]/45 text-[#8BE7F1]'
                      : done
                        ? 'border-[#202A38] bg-[#111720] text-[#36C994]'
                        : 'border-[#202A38]/70 bg-[#0B0F15]/60 text-[#6F8098]'
                  }`}
                  title={label}
                >
                  {label}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Signature Anticipatory Pipeline */}
      <IntelligenceFlow step={activeStep} totalCatalogueCount={totalCatalogueCount} compact />

      {/* Three-Zone Signature Intelligence Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT — SHOPPER INPUT */}
        <Panel
          title="Shopper Input"
          subtitle="Stream word-by-word, type custom requests, or inject mid-stream changes"
          rightSlot={
            <span className="text-[11px] font-mono-tech text-[#9FB0C6] tabular-nums whitespace-nowrap">
              {activeStep
                ? `Token ${String(activeStep.tokenIndex + 1).padStart(2, '0')}/${String(activeStep.totalTokens).padStart(2, '0')}`
                : `Token 00/${String(steps.length).padStart(2, '0')}`}
            </span>
          }
          className="xl:col-span-4"
        >
          {/* Stream Telemetry Bar */}
          <div className="flex items-center justify-between text-[11.5px] font-mono-tech pb-3 mb-3.5 border-b border-[#202A38]">
            <span className="flex items-center gap-2">
              {isPlaying && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#49D5E6] animate-live-signal" aria-hidden="true" />
              )}
              <span className={isPlaying ? 'text-[#49D5E6]' : 'text-[#9FB0C6]'}>
                {isPlaying
                  ? 'Streaming Live'
                  : currentStepIdx >= steps.length - 1 && steps.length > 0
                    ? 'Stream Complete'
                    : currentStepIdx < 0
                      ? 'Ready to Stream'
                      : 'Paused'}
              </span>
            </span>
            <span className="text-[#6F8098] tabular-nums">{speedMs}ms / token</span>
          </div>

          {/* Progressive Token Stream Box */}
          <div
            className={`min-h-[118px] rounded-[12px] border border-[#202A38] bg-[#0B0F15] p-4 ${
              judgeMode ? 'text-[15px]' : 'text-[13.5px]'
            }`}
            aria-live="polite"
            aria-label="Progressive shopper token stream"
          >
            {steps.length === 0 ? (
              <span className="text-[#6F8098] text-xs">
                Enter or choose a shopper request below to initialize the token stream.
              </span>
            ) : currentStepIdx < 0 ? (
              <div className="space-y-2">
                <div className="text-[11px] font-mono-tech text-[#6F8098]">
                  Queued ({steps.length} tokens) · Press Play or Step
                </div>
                <p className="text-xs font-mono-tech text-[#495668] leading-relaxed">
                  {steps.map((s) => s.token).join(' ')}
                </p>
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 leading-relaxed font-mono-tech">
                {steps.map((s, idx) => {
                  const isCurrent = idx === currentStepIdx;
                  const isReceived = idx < currentStepIdx;
                  return (
                    <button
                      key={`${s.token}-${idx}`}
                      type="button"
                      onClick={() => onSelectStepIdx(idx)}
                      className={`px-2.5 py-1 rounded-[8px] transition-all duration-150 ${
                        isCurrent
                          ? 'animate-token-arrive bg-[#153740]/70 text-[#EDF3FC] border border-[#49D5E6]/80 font-medium'
                          : isReceived
                            ? 'bg-[#151D28] text-[#9FB0C6] border border-[#202A38] hover:border-[#35465B]'
                            : 'text-[#495668] border border-transparent hover:text-[#6F8098]'
                      }`}
                      title={`Jump to token ${idx + 1}: "${s.token}"`}
                    >
                      {s.token}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Playback Controls */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={steps.length === 0}
              className="px-3 py-1.5 rounded-[9px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {isPlaying ? 'Pause' : currentStepIdx >= steps.length - 1 ? 'Replay' : 'Play Stream'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectStepIdx(Math.max(0, currentStepIdx - 1))}
              disabled={currentStepIdx <= 0}
              className="p-1.5 rounded-[9px] border border-[#283445] bg-[#151D28] text-[#9FB0C6] hover:text-[#EDF3FC] hover:border-[#35465B] disabled:opacity-35 transition-colors"
              aria-label="Previous token"
              title="Previous token"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectStepIdx(Math.min(steps.length - 1, currentStepIdx + 1))}
              disabled={steps.length === 0 || currentStepIdx >= steps.length - 1}
              className="px-2.5 py-1.5 rounded-[9px] border border-[#283445] bg-[#151D28] text-[#EDF3FC] hover:border-[#49D5E6]/70 disabled:opacity-35 text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors"
              aria-label="Step next token"
            >
              <span>Step</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onReset}
              className="p-1.5 rounded-[9px] border border-[#283445] bg-[#151D28] text-[#9FB0C6] hover:text-[#EDF3FC] hover:border-[#35465B] transition-colors"
              aria-label="Reset stream"
              title="Reset to start"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onReplay}
              className="p-1.5 rounded-[9px] border border-[#283445] bg-[#151D28] text-[#9FB0C6] hover:text-[#EDF3FC] hover:border-[#35465B] transition-colors"
              aria-label="Replay stream from token 1"
              title="Replay stream"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Token Speed Control */}
          <div className="mt-4 pt-3.5 border-t border-[#202A38]">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="stream-speed-slider" className="text-[#9FB0C6]">
                Token Arrival Pace
              </label>
              <span className="font-mono-tech text-[#6F8098] tabular-nums">
                {speedMs <= 300 ? 'Fast' : speedMs <= 650 ? 'Balanced' : 'Presentation'} ({speedMs}ms)
              </span>
            </div>
            <input
              id="stream-speed-slider"
              type="range"
              min={150}
              max={1100}
              step={50}
              value={speedMs}
              onChange={(e) => onChangeSpeedMs(Number(e.target.value))}
              className="w-full accent-[#49D5E6] cursor-pointer"
            />
          </div>

          {/* Custom Request Input */}
          <form onSubmit={handleApplyStream} className="mt-4 pt-3.5 border-t border-[#202A38] space-y-2.5">
            <label htmlFor="shopper-prompt-input" className="block text-xs font-medium text-[#9FB0C6]">
              Live Typing or Full Request
            </label>
            <textarea
              id="shopper-prompt-input"
              rows={2}
              value={customDraft}
              onChange={(e) => setCustomDraft(e.target.value)}
              placeholder="e.g. Black running shoes size 9 under 2000 from Nike"
              className="w-full rounded-[10px] border border-[#283445] bg-[#0B0F15] px-3 py-2.5 text-xs font-mono-tech text-[#EDF3FC] placeholder:text-[#495668] focus:border-[#49D5E6] focus:outline-none resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                className="px-3.5 py-2 rounded-[10px] bg-[#151D28] border border-[#283445] hover:border-[#49D5E6]/70 text-xs font-medium text-[#EDF3FC] transition-colors whitespace-nowrap"
              >
                Convert to Token Stream
              </button>
              <span className="text-[11px] font-mono-tech text-[#6F8098] tabular-nums">
                {customDraft.trim() ? customDraft.trim().split(/\s+/).length : 0} words
              </span>
            </div>
          </form>

          {/* Mid-Stream Correction Injector */}
          <div className="mt-4 pt-3.5 border-t border-[#202A38] space-y-2">
            <label
              htmlFor="correction-inject-input"
              className="text-xs font-medium text-[#E8B45A] flex items-center gap-1.5"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Inject Mid-Stream Correction</span>
            </label>
            <div className="flex gap-2">
              <input
                id="correction-inject-input"
                type="text"
                value={correctionInput}
                onChange={(e) => setCorrectionInput(e.target.value)}
                className="flex-1 min-w-0 rounded-[10px] border border-[#283445] bg-[#0B0F15] px-3 py-2 text-xs font-mono-tech text-[#EDF3FC] focus:border-[#E8B45A] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (correctionInput.trim()) onInjectCorrection(correctionInput.trim());
                }}
                className="px-3.5 py-2 rounded-[10px] border border-[#E8B45A]/50 bg-[#E8B45A]/10 text-[#E8B45A] hover:bg-[#E8B45A]/20 text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                Append
              </button>
            </div>
          </div>

          {/* Curated Presets */}
          <div className="mt-4 pt-3.5 border-t border-[#202A38]">
            <div className="text-xs font-medium text-[#9FB0C6] mb-2.5">Preset Scenarios</div>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_SCENARIOS.map((preset) => {
                const selected = promptText.trim() === preset.prompt.trim();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangePromptText(preset.prompt)}
                    className={`text-left px-3 py-2 rounded-[10px] border text-xs transition-all duration-150 ${
                      selected
                        ? 'border-[#49D5E6]/70 bg-[#153740]/35 text-[#EDF3FC]'
                        : 'border-[#202A38] bg-[#0B0F15] text-[#9FB0C6] hover:border-[#283445] hover:text-[#EDF3FC]'
                    }`}
                  >
                    <div className="font-medium truncate">{preset.label}</div>
                    <div className="text-[10.5px] font-mono-tech text-[#6F8098] truncate mt-0.5">
                      {preset.category}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Panel>

        {/* CENTER — INTENT INTELLIGENCE + DECISION GATE */}
        <div className="xl:col-span-4 space-y-5">
          {/* Intent Intelligence */}
          <Panel
            title="Intent Intelligence"
            subtitle="Structured constraints parsed token-by-token with correction tracking"
            rightSlot={
              activeStep?.correctionDetected ? (
                <span className="text-[11px] font-mono-tech font-medium text-[#E8B45A] flex items-center gap-1 whitespace-nowrap">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>CORRECTION DETECTED</span>
                </span>
              ) : undefined
            }
          >
            {activeStep?.correctionDetected && activeStep.correctionDetail && (
              <div className="mb-3.5 rounded-[10px] border border-[#E8B45A]/50 bg-[#E8B45A]/10 px-3.5 py-2.5 text-xs font-mono-tech text-[#E8B45A] animate-token-arrive">
                {activeStep.correctionDetail} — Decision stability reset.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SLOT_ORDER.map((key) => {
                const slot = activeStep?.slots[key];
                const meta = slot
                  ? slotStatusMeta(slot)
                  : { label: 'Missing', color: 'text-[#495668]' };
                const isUpdatedNow = slot?.status === 'updated';
                const isActiveVal = Boolean(slot?.value);

                return (
                  <div
                    key={key}
                    className={`rounded-[12px] border p-3.5 transition-all duration-150 ${
                      isUpdatedNow
                        ? 'border-[#E8B45A]/65 bg-[#E8B45A]/[0.06]'
                        : isActiveVal
                          ? 'border-[#283445] bg-[#0B0F15]'
                          : 'border-[#202A38]/80 bg-[#0B0F15]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-tech uppercase tracking-wider text-[#6F8098]">
                        {slot?.label ?? key}
                      </span>
                      <span className={`text-[10.5px] font-mono-tech font-medium ${meta.color}`}>
                        {meta.label}
                      </span>
                    </div>

                    <div className="mt-2 min-h-[24px] flex items-center gap-2 flex-wrap">
                      {slot?.previousValue && slot.status === 'updated' && (
                        <>
                          <span className="text-xs font-mono-tech text-[#6F8098] line-through">
                            {slot.previousValue}
                          </span>
                          <ArrowRight className="w-3 h-3 text-[#E8B45A]" aria-hidden="true" />
                        </>
                      )}
                      <span
                        className={`font-mono-tech font-medium ${
                          judgeMode ? 'text-[15px]' : 'text-[14px]'
                        } ${isActiveVal ? 'text-[#EDF3FC]' : 'text-[#495668]'}`}
                      >
                        {slot?.value ?? 'Unspecified'}
                      </span>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-[#202A38] flex items-center justify-between gap-2 text-[10.5px] font-mono-tech text-[#6F8098] tabular-nums">
                      <span className="whitespace-nowrap truncate">
                        {isActiveVal
                          ? slot?.source === 'user-confirmed'
                            ? 'User'
                            : 'Inferred'
                          : 'Awaiting'}
                      </span>
                      {isActiveVal && slot && (
                        <span className="whitespace-nowrap shrink-0">
                          T{slot.detectedAtToken !== null ? slot.detectedAtToken + 1 : '-'} ·{' '}
                          {Math.round(slot.confidence * 100)}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Decision Gate */}
          <Panel
            title="Decision Gate"
            subtitle="Safety-verified autonomous WAIT / SEARCH / COMMIT engine"
            rightSlot={
              activeStep && (
                <span className="text-xs font-mono-tech text-[#9FB0C6] tabular-nums">
                  Conf {(activeStep.confidence * 100).toFixed(1)}%
                </span>
              )
            }
          >
            <div className={`rounded-[14px] border p-4 transition-all duration-200 ${dStyle.surface}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono-tech uppercase tracking-[0.12em] text-[#6F8098]">
                    {dStyle.subtitle}
                  </div>
                  <div
                    className={`mt-1.5 font-mono-tech font-semibold tracking-tight flex items-center gap-2 ${
                      judgeMode ? 'text-[26px]' : 'text-[22px]'
                    } leading-none ${dStyle.text}`}
                  >
                    {activeStep?.decision === 'COMMIT' ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : activeStep?.decision === 'SEARCH' ? (
                      <Search className="w-5 h-5" />
                    ) : (
                      <ShieldCheck className="w-5 h-5" />
                    )}
                    <span>{activeStep ? activeStep.decision : 'STANDBY'}</span>
                  </div>
                </div>
                <div className="text-right font-mono-tech text-xs tabular-nums">
                  <div className="text-[#6F8098]">Risk / Uncertainty</div>
                  <div className="text-[#EDF3FC] mt-0.5">
                    {activeStep
                      ? `${Math.round(activeStep.riskScore * 100)}% / ${Math.round(activeStep.uncertainty * 100)}%`
                      : '— / —'}
                  </div>
                </div>
              </div>

              <p className="mt-3 text-[13px] text-[#EDF3FC] leading-relaxed">
                {activeStep?.decisionReason ??
                  'Step or play the token stream to observe real-time policy decisions.'}
              </p>

              {activeStep && activeStep.decisionTrail.length > 0 && (
                <div className="mt-3.5 pt-3 border-t border-[#202A38] flex items-center gap-1.5 flex-wrap text-[11px] font-mono-tech">
                  <span className="text-[#6F8098] mr-1">Trail:</span>
                  {activeStep.decisionTrail.slice(-6).map((act, idx, arr) => (
                    <React.Fragment key={`${act}-${idx}`}>
                      <span
                        className={
                          act === 'COMMIT'
                            ? 'text-[#36C994] font-semibold'
                            : act === 'SEARCH'
                              ? 'text-[#49D5E6]'
                              : 'text-[#E8B45A]'
                        }
                      >
                        {act}
                      </span>
                      {idx < arr.length - 1 && (
                        <span className="text-[#495668]" aria-hidden="true">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            {/* Real Decision Explanation */}
            <div className="mt-3.5 rounded-[12px] border border-[#202A38] bg-[#0B0F15] p-3.5">
              <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#9FB0C6] mb-1">
                Policy Reasoning
              </div>
              <p className="text-xs text-[#EDF3FC] leading-relaxed">
                {activeStep?.whyExplanation ??
                  'AgentX evaluates category certainty, correction lockouts, candidate isolation, and calibrated confidence before committing.'}
              </p>
            </div>

            {/* 6 Safety Guardrails */}
            {activeStep && (
              <div className="mt-3.5 space-y-2">
                <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#6F8098]">
                  Commit Safety Guardrails
                </div>
                <div className="space-y-1.5">
                  {activeStep.guardChecks.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-[#202A38] bg-[#0B0F15] px-3 py-2 text-[12px]"
                      title={g.detail}
                    >
                      <span className="text-[#9FB0C6]">{g.label}</span>
                      <span
                        className={`font-mono-tech text-[11px] font-medium shrink-0 ${
                          g.passed ? 'text-[#36C994]' : 'text-[#E8B45A]'
                        }`}
                      >
                        {g.passed ? 'PASS' : 'HOLD'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>
        </div>

        {/* RIGHT — CANDIDATE INTELLIGENCE */}
        <div className="xl:col-span-4 space-y-5">
          {/* Candidate Reduction Monitor */}
          <Panel
            title="Candidate Intelligence"
            subtitle="Live catalogue narrowing and correction recovery"
            rightSlot={
              activeStep?.candidateSpaceRebuilt ? (
                <span className="text-[11px] font-mono-tech font-medium text-[#E8B45A] whitespace-nowrap">
                  SPACE REBUILT
                </span>
              ) : undefined
            }
          >
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="text-[28px] leading-none font-mono-tech font-semibold text-[#EDF3FC] tabular-nums">
                  {activeStep ? activeStep.candidateCount : totalCatalogueCount}
                  <span className="text-xs font-normal text-[#6F8098] ml-1.5">
                    / {totalCatalogueCount} eligible
                  </span>
                </div>
                <div className="text-xs text-[#9FB0C6] mt-1.5 font-mono-tech tabular-nums">
                  {activeStep
                    ? `${activeStep.eliminatedPct}% narrowed · ${activeStep.searchDecision.budgetUsed}/${activeStep.searchDecision.budgetMax} searches`
                    : '0.0% narrowed · full catalogue indexed'}
                </div>
              </div>
              {activeStep && (
                <div className="text-right text-xs font-mono-tech tabular-nums">
                  <div className="text-[#6F8098]">Step Δ</div>
                  <div
                    className={
                      activeStep.candidateCount > activeStep.previousCandidateCount
                        ? 'text-[#E8B45A]'
                        : activeStep.candidateCount < activeStep.previousCandidateCount
                          ? 'text-[#49D5E6]'
                          : 'text-[#6F8098]'
                    }
                  >
                    {activeStep.previousCandidateCount} → {activeStep.candidateCount}
                  </div>
                </div>
              )}
            </div>

            {/* Thin Candidate Reduction Bar */}
            <div className="mt-4">
              <div className="h-2.5 w-full rounded-full bg-[#0B0F15] border border-[#202A38] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${
                    activeStep?.decision === 'COMMIT'
                      ? 'bg-[#36C994]'
                      : activeStep?.candidateSpaceRebuilt
                        ? 'bg-[#E8B45A]'
                        : 'bg-[#49D5E6]'
                  }`}
                  style={{ width: `${remainingRatio}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tech text-[#6F8098] tabular-nums">
                <span>{totalCatalogueCount} Indexed</span>
                <span>
                  {activeStep?.searchDecision.executed
                    ? `Search executed (${activeStep.searchDecision.latencyMs.toFixed(2)}ms)`
                    : activeStep?.searchDecision.cacheHit
                      ? 'Served from query cache'
                      : 'Search skipped by policy'}
                </span>
              </div>
            </div>

            {/* Token-by-Token Narrowing Strip */}
            {activeStep && activeStep.candidateHistory.length > 0 && (
              <div className="mt-4 pt-3.5 border-t border-[#202A38]">
                <div className="text-[11px] font-mono-tech uppercase tracking-wider text-[#6F8098] mb-2">
                  Narrowing Progression
                </div>
                <div className="flex items-end gap-1.5 h-14">
                  {activeStep.candidateHistory.map((pt) => {
                    const heightPct = Math.max(
                      12,
                      Math.round((pt.count / Math.max(1, totalCatalogueCount)) * 100)
                    );
                    return (
                      <button
                        key={pt.tokenIndex}
                        type="button"
                        onClick={() => onSelectStepIdx(pt.tokenIndex)}
                        title={`Token ${pt.tokenIndex + 1} ("${pt.token}"): ${pt.count} matching${pt.rebuilt ? ' [REBUILT]' : ''}`}
                        className="flex-1 h-full flex flex-col justify-end group"
                      >
                        <div
                          className={`w-full rounded-t-[4px] transition-all ${
                            pt.rebuilt
                              ? 'bg-[#E8B45A]'
                              : pt.tokenIndex === activeStep.tokenIndex
                                ? 'bg-[#49D5E6]'
                                : 'bg-[#283445] group-hover:bg-[#8C7BFF]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Panel>

          {/* Ranked Product Candidates */}
          <Panel
            title="Matching Products"
            subtitle={
              activeStep
                ? `Top ${Math.min(6, activeStep.candidates.length)} of ${activeStep.candidateCount} matching items`
                : 'Stream tokens to inspect ranked catalogue candidates'
            }
          >
            {!activeStep ? (
              <div className="py-10 text-center text-xs text-[#6F8098]">
                Play or step through the stream to inspect ranked product candidates.
              </div>
            ) : activeStep.candidates.length === 0 ? (
              <div className="py-10 text-center">
                <div className="text-sm font-medium text-[#F16D78]">
                  No Matching Products in Catalogue
                </div>
                <p className="mt-1.5 text-xs text-[#9FB0C6]">
                  Active constraints conflict with available inventory. Inject a correction or relax
                  budget/size to rebuild candidates.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
                {activeStep.candidates.slice(0, 6).map((item) => {
                  const isCommittedCard =
                    activeStep.decision === 'COMMIT' &&
                    activeStep.committedProduct?.id === item.product.id;

                  return (
                    <div
                      key={item.product.id}
                      className={`rounded-[12px] border p-3 flex gap-3 transition-all duration-150 ${
                        isCommittedCard
                          ? 'border-[#36C994]/70 bg-[#36C994]/[0.07]'
                          : 'border-[#202A38] bg-[#0B0F15] hover:border-[#283445]'
                      }`}
                    >
                      <ResilientProductImage
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="w-16 h-14 rounded-[8px] shrink-0 border border-[#202A38]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-medium text-[#EDF3FC] truncate">
                              {item.product.name}
                            </div>
                            <div className="text-[11px] text-[#9FB0C6] mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span>{item.product.brand}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.product.colour}</span>
                              {item.product.sizes.length > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tech">
                                    Sz {item.product.sizes.slice(0, 4).join('/')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-xs font-mono-tech font-semibold text-[#EDF3FC] tabular-nums">
                              ₹{item.product.price.toLocaleString('en-IN')}
                            </div>
                            <div
                              className={`text-[10.5px] font-mono-tech mt-0.5 ${
                                isCommittedCard
                                  ? 'text-[#36C994] font-semibold'
                                  : item.isTopCandidate
                                    ? 'text-[#49D5E6]'
                                    : 'text-[#6F8098]'
                              }`}
                            >
                              {isCommittedCard
                                ? 'COMMITTED'
                                : `Score ${(item.score * 100).toFixed(0)}%`}
                            </div>
                          </div>
                        </div>

                        <div className="mt-1.5 text-[11px] text-[#6F8098] truncate">
                          <span className="text-[#36C994]">Matches:</span>{' '}
                          {item.matchedConstraints.length > 0
                            ? item.matchedConstraints.join(' · ')
                            : 'Catalogue baseline'}
                        </div>
                        {item.missingConstraints.length > 0 && (
                          <div className="text-[10.5px] text-[#6F8098] truncate">
                            Open: {item.missingConstraints.slice(0, 3).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* BOTTOM — CHRONOLOGICAL DECISION TIMELINE */}
      <Panel
        title="Decision Timeline"
        subtitle="Chronological reasoning, search policy, and guardrail event trace"
        wrapHeader
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-[#0B0F15] border border-[#202A38] rounded-[10px] p-1">
              {(['ALL', 'TOKEN', 'INTENT', 'SEARCH', 'DECISION', 'CORRECTION'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTimelineFilter(cat)}
                    className={`px-2.5 py-1 rounded-[7px] text-[11px] font-mono-tech transition-colors whitespace-nowrap ${
                      timelineFilter === cat
                        ? 'bg-[#151D28] text-[#49D5E6]'
                        : 'text-[#6F8098] hover:text-[#EDF3FC]'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setAutoScrollTimeline((v) => !v)}
              className={`px-3 py-1.5 rounded-[10px] border text-[11px] font-mono-tech whitespace-nowrap transition-colors ${
                autoScrollTimeline
                  ? 'border-[#49D5E6]/50 text-[#49D5E6] bg-[#153740]/30'
                  : 'border-[#202A38] text-[#6F8098] bg-[#0B0F15]'
              }`}
            >
              Auto-scroll: {autoScrollTimeline ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={handleExportTrace}
              disabled={!activeStep}
              className="px-3 py-1.5 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#35465B] text-[11px] font-mono-tech text-[#9FB0C6] hover:text-[#EDF3FC] flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 transition-colors"
            >
              {copiedExport ? (
                <Check className="w-3 h-3 text-[#36C994]" />
              ) : (
                <Download className="w-3 h-3" />
              )}
              <span>{copiedExport ? 'Copied JSON' : 'Export JSON'}</span>
            </button>
          </div>
        }
      >
        {filteredEvents.length === 0 ? (
          <div className="py-8 text-center text-xs font-mono-tech text-[#6F8098]">
            No timeline events yet. Start or step through the simulation stream above.
          </div>
        ) : (
          <div
            ref={timelineRef}
            className="max-h-[220px] overflow-y-auto divide-y divide-[#202A38] font-mono-tech text-xs pr-1"
          >
            {filteredEvents.map((ev) => {
              const sevColor =
                ev.severity === 'success'
                  ? 'text-[#36C994]'
                  : ev.severity === 'cyan'
                    ? 'text-[#49D5E6]'
                    : ev.severity === 'warning'
                      ? 'text-[#E8B45A]'
                      : ev.severity === 'error'
                        ? 'text-[#F16D78]'
                        : 'text-[#9FB0C6]';
              return (
                <div
                  key={ev.id}
                  className="py-2 flex items-baseline justify-between gap-4 hover:bg-[#151D28]/60 px-2.5 rounded-[8px] transition-colors"
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="text-[#6F8098] tabular-nums shrink-0">
                      {`00:${String(Math.floor(ev.timestampMs / 1000)).padStart(2, '0')}.${String(ev.timestampMs % 1000).padStart(3, '0')}`}
                    </span>
                    <span className={`font-medium shrink-0 ${sevColor}`}>{ev.title}</span>
                    <span className="text-[#35465B]" aria-hidden="true">—</span>
                    <span className="text-[#9FB0C6] truncate">{ev.description}</span>
                  </div>
                  {ev.latencyMs !== undefined && (
                    <span className="text-[#6F8098] tabular-nums shrink-0">
                      {ev.latencyMs.toFixed(2)}ms
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
};
