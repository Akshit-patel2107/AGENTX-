import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Cpu,
  Database,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { NavigationPageId } from '../engine/types';
import { AgentXBrand } from './AgentXBrand';

interface NavGroup {
  section: string;
  items: {
    id: NavigationPageId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    section: 'Overview',
    items: [{ id: 'command-center', label: 'Command Center', icon: LayoutDashboard }]
  },
  {
    section: 'Intelligence',
    items: [
      { id: 'live-simulator', label: 'Live Simulator', icon: Radar },
      { id: 'decision-engine', label: 'Decision Engine', icon: Cpu },
      { id: 'search-intelligence', label: 'Search Intelligence', icon: Search }
    ]
  },
  {
    section: 'Performance',
    items: [
      { id: 'benchmark-arena', label: 'Benchmark Arena', icon: BarChart3 },
      { id: 'evaluation-reports', label: 'Evaluation Reports', icon: FileSpreadsheet }
    ]
  },
  {
    section: 'Research',
    items: [
      { id: 'robustness-lab', label: 'Robustness Lab', icon: ShieldAlert },
      { id: 'experiments', label: 'Experiment Vault', icon: FlaskConical },
      { id: 'catalogue-explorer', label: 'Catalogue Explorer', icon: Database }
    ]
  },
  {
    section: 'System',
    items: [
      { id: 'agent-configuration', label: 'Agent Configuration', icon: SlidersHorizontal },
      { id: 'system-health', label: 'System Health', icon: Activity },
      { id: 'documentation', label: 'Documentation', icon: BookOpen }
    ]
  }
];

export const PAGE_METADATA: Record<
  NavigationPageId,
  { section: string; title: string; subtitle: string }
> = {
  'command-center': {
    section: 'Overview',
    title: 'Command Center',
    subtitle: 'Monitor anticipation, decisions, product discovery, and system performance.'
  },
  'live-simulator': {
    section: 'Intelligence',
    title: 'Live Simulator',
    subtitle: 'Stream shopper intent word-by-word and inspect real-time slot extraction, search gating, and safe commitments.'
  },
  'decision-engine': {
    section: 'Intelligence',
    title: 'Decision Engine',
    subtitle: 'Monitor the 6-stage anticipatory pipeline, confidence calibration, and commit safety guardrails.'
  },
  'search-intelligence': {
    section: 'Intelligence',
    title: 'Search Intelligence',
    subtitle: 'Information-gain gated catalogue querying, query-signature caching, and search budget control.'
  },
  'benchmark-arena': {
    section: 'Performance',
    title: 'Benchmark Arena',
    subtitle: 'Measure anticipation performance against the full-request starter-kit baseline.'
  },
  'evaluation-reports': {
    section: 'Performance',
    title: 'Evaluation Reports',
    subtitle: 'Per-request audit trail across standard and adversarial benchmark suites.'
  },
  'robustness-lab': {
    section: 'Research',
    title: 'Robustness Lab',
    subtitle: 'Behavioral stress-testing across corrections, typos, Hinglish, negations, and ambiguity.'
  },
  experiments: {
    section: 'Research',
    title: 'Experiment Vault',
    subtitle: 'Versioned policy snapshots, side-by-side comparison, and configuration restore.'
  },
  'catalogue-explorer': {
    section: 'Research',
    title: 'Catalogue Explorer',
    subtitle: 'Searchable commerce inventory, attribute coverage diagnostics, and SKU inspection.'
  },
  'agent-configuration': {
    section: 'System',
    title: 'Agent Configuration',
    subtitle: 'Tune live parser, decision policy, and search budget parameters driving the engine.'
  },
  'system-health': {
    section: 'System',
    title: 'System Health',
    subtitle: 'Verified runtime diagnostics, measured local engine latency, and service readiness.'
  },
  documentation: {
    section: 'System',
    title: 'Documentation',
    subtitle: 'Technical specification of AgentX streaming inference, guardrails, and Judge Demo script.'
  }
};

interface SidebarProps {
  activePage: NavigationPageId;
  onSelectPage: (page: NavigationPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  judgeMode: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onSelectPage,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  judgeMode
}) => {
  const groupsToShow = judgeMode
    ? [
        {
          section: 'Judge Presentation',
          items: [
            { id: 'command-center' as NavigationPageId, label: 'Command Center', icon: LayoutDashboard },
            { id: 'live-simulator' as NavigationPageId, label: 'Live Simulator', icon: Radar },
            { id: 'benchmark-arena' as NavigationPageId, label: 'Benchmark Arena', icon: BarChart3 },
            { id: 'robustness-lab' as NavigationPageId, label: 'Robustness Lab', icon: ShieldAlert }
          ]
        }
      ]
    : NAV_GROUPS;

  const navContent = (
    <div className="flex flex-col h-full bg-[#090C11] border-r border-[#202A38]">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#202A38] shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectPage('command-center');
            onCloseMobile();
          }}
          className="text-left focus-visible:outline-none"
          aria-label="Go to AgentX Command Center"
        >
          <AgentXBrand collapsed={collapsed} />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-2 rounded-lg text-[#9FB0C6] hover:text-[#EDF3FC] hover:bg-[#151D28] transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto py-5 px-3 space-y-6" aria-label="Primary Navigation">
        {groupsToShow.map((group) => (
          <div key={group.section}>
            {!collapsed && (
              <div className="px-2.5 mb-2 text-[10.5px] font-medium tracking-[0.12em] text-[#6F8098] uppercase">
                {group.section}
              </div>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPage(item.id);
                        onCloseMobile();
                      }}
                      title={collapsed ? item.label : undefined}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group relative w-full flex items-center gap-3 rounded-[10px] transition-all duration-150 ${
                        collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
                      } ${
                        isActive
                          ? 'bg-[#151D28] text-[#EDF3FC]'
                          : 'text-[#9FB0C6] hover:text-[#EDF3FC] hover:bg-[#111720]'
                      }`}
                    >
                      {isActive && (
                        <span
                          className="absolute left-0 top-2 bottom-2 w-[2px] rounded-r bg-[#49D5E6]"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={`w-[16px] h-[16px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#49D5E6]'
                            : 'text-[#6F8098] group-hover:text-[#9FB0C6]'
                        }`}
                      />
                      {!collapsed && (
                        <span className="text-[13.5px] font-medium truncate whitespace-nowrap">
                          {item.label}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Quiet Sidebar Footer */}
      <div className="hidden lg:flex items-center justify-between px-3.5 py-3 border-t border-[#202A38] shrink-0">
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#9FB0C6] truncate">
              Techfest IIT Bombay
            </div>
            <div className="text-[10.5px] font-mono-tech text-[#6F8098] truncate">
              Local Engine · v1
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-2 rounded-lg text-[#6F8098] hover:text-[#EDF3FC] hover:bg-[#151D28] transition-colors shrink-0"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#080B10]/80 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[268px] max-w-[85vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
