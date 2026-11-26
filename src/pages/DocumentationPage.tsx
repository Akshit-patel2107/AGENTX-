import React from 'react';
import { ArrowRight } from 'lucide-react';
import { NavigationPageId } from '../engine/types';
import { Panel } from '../components/UiPrimitives';

interface DocumentationPageProps {
  onNavigate: (page: NavigationPageId) => void;
}

export const DocumentationPage: React.FC<DocumentationPageProps> = ({ onNavigate }) => {
  return (
    <div className="space-y-6 animate-panel-enter max-w-5xl">
      <div className="rounded-[18px] border border-[#202A38] ax-hero-atmosphere p-6">
        <div className="text-[11px] font-mono-tech uppercase tracking-[0.14em] text-[#49D5E6]">
          AgentX Challenge · Techfest, IIT Bombay
        </div>
        <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
          Anticipatory Commerce Architecture
        </h1>
        <p className="mt-2 text-[14px] text-[#9FB0C6] leading-relaxed max-w-3xl">
          AgentX interprets streaming shopper requests word-by-word instead of waiting passively for
          a completed query. At every arriving token, the system updates structured constraint slots,
          decides whether a catalogue query has sufficient information gain to spend search budget,
          and authorizes commitment only when all six safety guardrails pass.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel title="01. Streaming Intent Interpreter">
          <ul className="space-y-2.5 text-[13px] text-[#9FB0C6] leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-[#EDF3FC] font-medium">Incremental Slot Extraction:</strong>{' '}
              Parses Category, Colour, Size, Budget, Brand, and Semantic Traits token-by-token.
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">Typo & Hinglish Recovery:</strong>{' '}
              Applies Levenshtein similarity matching and Hindi-English code-mix normalization
              (kaala, safed, joote, hazaar, chahiye).
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">Correction & Negation Handling:</strong>{' '}
              Detects mid-stream overrides ("actually white", "no, size 10") and negative
              constraints ("not black"), preserving prior values for visual diffs.
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">Inferred vs User-Confirmed:</strong>{' '}
              Similarity cues ("something like Nike") are tagged inferred and never treated as
              confirmed hard constraints.
            </li>
          </ul>
        </Panel>

        <Panel title="02. Search Intelligence & Decision Gate">
          <ul className="space-y-2.5 text-[13px] text-[#9FB0C6] leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-[#EDF3FC] font-medium">Information-Gain Gating:</strong> Skips
              redundant catalogue calls when a token adds no filtering power or falls below the
              configured reduction threshold.
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">Query-Signature Cache:</strong> Serves
              repeated constraint states at zero search budget cost.
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">Non-Monotonic Candidate Rebuild:</strong>{' '}
              When a correction invalidates prior filters, the candidate space expands cleanly and
              resets stability counters.
            </li>
            <li>
              <strong className="text-[#EDF3FC] font-medium">6-Point Commit Guard:</strong> Verifies
              category lock, zero correction lockout, zero ambiguity, candidate isolation, stability
              streak, and calibrated confidence floor.
            </li>
          </ul>
        </Panel>
      </div>

      <Panel
        title="03. Judge Presentation Walkthrough"
        subtitle="Repeatable deterministic flow optimized for Techfest IIT Bombay evaluation"
      >
        <ol className="space-y-2.5 text-[13px] text-[#9FB0C6] leading-relaxed list-decimal pl-5">
          <li>
            Start on <strong className="text-[#EDF3FC] font-medium">Command Center</strong> to view
            the 5-stage Anticipatory Pipeline and click{' '}
            <strong className="text-[#49D5E6] font-medium">Run Evaluation</strong> to populate
            verified Baseline vs AgentX metrics and charts.
          </li>
          <li>
            Toggle <strong className="text-[#49D5E6] font-medium">Judge Mode</strong> in the top bar
            (or press{' '}
            <kbd className="font-mono-tech px-1.5 py-0.5 rounded bg-[#0B0F15] border border-[#283445] text-[11px]">
              Shift+J
            </kbd>
            ) and open the <strong className="text-[#EDF3FC] font-medium">Live Simulator</strong>.
          </li>
          <li>
            Select the <strong className="text-[#EDF3FC] font-medium">Colour correction</strong>{' '}
            preset and stream word-by-word to show slot extraction, candidate narrowing, mid-stream{' '}
            <span className="font-mono-tech text-[#E8B45A]">Black → White</span> override recovery,
            candidate rebuild, and safe commitment.
          </li>
          <li>
            Open <strong className="text-[#EDF3FC] font-medium">Benchmark Arena</strong> and{' '}
            <strong className="text-[#EDF3FC] font-medium">Robustness Lab</strong> to inspect
            measured performance across all 32 streaming cases and 10 adversarial categories.
          </li>
        </ol>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('live-simulator')}
            className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] flex items-center gap-1.5 transition-colors"
          >
            <span>Open Live Simulator</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('benchmark-arena')}
            className="px-4 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/60 text-xs font-medium text-[#EDF3FC] transition-colors"
          >
            Open Benchmark Arena
          </button>
        </div>
      </Panel>
    </div>
  );
};
