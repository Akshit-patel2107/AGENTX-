import React from 'react';
import { Menu, Presentation, SlidersHorizontal } from 'lucide-react';
import { NavigationPageId } from '../engine/types';
import { PAGE_METADATA } from './Sidebar';

interface TopBarProps {
  activePage: NavigationPageId;
  activeExperimentId: string;
  judgeMode: boolean;
  onToggleJudgeMode: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (page: NavigationPageId) => void;
  isSimStreaming: boolean;
  backendConnected: boolean;
  activeQuerySummary?: {
    query: string;
    decision: string;
    candidateCount: number;
  } | null;
}

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  activeExperimentId,
  judgeMode,
  onToggleJudgeMode,
  onOpenMobileMenu,
  onNavigate,
  isSimStreaming,
  backendConnected,
  activeQuerySummary
}) => {
  const meta = PAGE_METADATA[activePage];
  const showContextReturn =
    Boolean(activeQuerySummary) &&
    activePage !== 'live-simulator' &&
    activePage !== 'command-center';

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#0B0F15]/92 backdrop-blur-md border-b border-[#202A38] px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Drawer Trigger + Breadcrumb + Active Query Continuity */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2.5 -ml-1 rounded-lg text-[#A9BAD0] hover:text-[#EDF3FC] hover:bg-[#151D28] transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0 text-[13.5px]">
          <span className="hidden sm:inline text-[#8496AE] whitespace-nowrap">{meta.section}</span>
          <span className="hidden sm:inline text-[#35465B]" aria-hidden="true">/</span>
          <span className="font-semibold text-[#EDF3FC] truncate whitespace-nowrap tracking-[-0.01em]">
            {meta.title}
          </span>
          {judgeMode && (
            <>
              <span className="hidden sm:inline text-[#35465B]" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-xs font-mono-tech text-[#49D5E6] whitespace-nowrap">
                Judge Mode
              </span>
            </>
          )}
        </div>

        {showContextReturn && activeQuerySummary && (
          <button
            type="button"
            onClick={() => onNavigate('live-simulator')}
            className="hidden xl:flex items-center gap-2 ml-2 pl-3 border-l border-[#202A38] text-xs text-[#A9BAD0] hover:text-[#EDF3FC] transition-colors min-w-0 max-w-[340px]"
            title="Return to active shopping stream in Live Simulator"
          >
            <span className="text-[#8496AE] shrink-0">Active query:</span>
            <span className="font-mono-tech text-[#EDF3FC] truncate">
              "{activeQuerySummary.query}"
            </span>
            <span
              className={`font-mono-tech shrink-0 ${
                activeQuerySummary.decision === 'COMMIT'
                  ? 'text-[#36C994]'
                  : activeQuerySummary.decision === 'SEARCH'
                    ? 'text-[#49D5E6]'
                    : 'text-[#E8B45A]'
              }`}
            >
              · {activeQuerySummary.decision}
            </span>
          </button>
        )}
      </div>

      {/* Right: Real Engine Status, Judge Presentation Control, Policy Settings */}
      <div className="flex items-center gap-3 shrink-0">
        <div
          className="hidden md:flex items-center gap-2.5 text-[12px] font-mono-tech text-[#A9BAD0] whitespace-nowrap"
          title={
            backendConnected
              ? 'Connected to Express /api/* stateful AgentX session backend'
              : 'Deterministic TypeScript anticipatory engine executing locally'
          }
        >
          <span className="flex items-center gap-1.5">
            {(isSimStreaming || backendConnected) && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isSimStreaming ? 'bg-[#49D5E6] animate-live-signal' : 'bg-[#36C994]'
                }`}
                aria-hidden="true"
              />
            )}
            <span
              className={
                isSimStreaming
                  ? 'text-[#49D5E6]'
                  : backendConnected
                    ? 'text-[#36C994]'
                    : 'text-[#A9BAD0]'
              }
            >
              {isSimStreaming ? 'Stream Active' : backendConnected ? 'API Connected' : 'Local Engine'}
            </span>
          </span>
          <span className="text-[#35465B]" aria-hidden="true">·</span>
          <span className="text-[#8496AE] tabular-nums">{activeExperimentId}</span>
        </div>

        <button
          type="button"
          onClick={onToggleJudgeMode}
          className={`px-3.5 py-2 rounded-[10px] text-xs font-medium border transition-colors duration-150 flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            judgeMode
              ? 'bg-[#153740]/60 border-[#49D5E6]/60 text-[#8BE7F1]'
              : 'bg-[#111720] border-[#283445] text-[#EDF3FC] hover:border-[#3A4C63] hover:bg-[#151D28]'
          }`}
          aria-pressed={judgeMode}
        >
          <Presentation className="w-3.5 h-3.5" />
          <span>{judgeMode ? 'Exit Judge Mode' : 'Judge Mode'}</span>
        </button>

        {!judgeMode && (
          <button
            type="button"
            onClick={() => onNavigate('agent-configuration')}
            className={`p-2 rounded-[10px] border transition-colors duration-150 shrink-0 ${
              activePage === 'agent-configuration'
                ? 'bg-[#151D28] border-[#49D5E6]/60 text-[#49D5E6]'
                : 'bg-[#111720] border-[#283445] text-[#A9BAD0] hover:text-[#EDF3FC] hover:border-[#3A4C63] hover:bg-[#151D28]'
            }`}
            aria-label="Open Agent Configuration"
            title="Agent Configuration"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
};
