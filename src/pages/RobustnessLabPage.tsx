import React, { useMemo, useState } from 'react';
import { Play, ShieldAlert } from 'lucide-react';
import { ROBUSTNESS_CATEGORIES, ROBUSTNESS_TESTS } from '../engine/robustness';
import {
  RobustnessCategoryId,
  RobustnessTestResult,
  SlotKey
} from '../engine/types';
import { Panel } from '../components/UiPrimitives';

interface RobustnessLabPageProps {
  results: Record<string, RobustnessTestResult>;
  onRunAll: () => void;
  onRunCategory: (cat: RobustnessCategoryId) => void;
  onRunSingle: (testId: string) => void;
  onLoadInSimulator: (prompt: string) => void;
}

export const RobustnessLabPage: React.FC<RobustnessLabPageProps> = ({
  results,
  onRunAll,
  onRunCategory,
  onRunSingle,
  onLoadInSimulator
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | RobustnessCategoryId>('ALL');
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);

  const categorySummaries = useMemo(() => {
    return ROBUSTNESS_CATEGORIES.map((cat) => {
      const tests = ROBUSTNESS_TESTS.filter((t) => t.category === cat);
      const ran = tests.map((t) => results[t.id]).filter(Boolean);
      const passed = ran.filter((r) => r.status === 'PASS').length;
      const failed = ran.filter((r) => r.status === 'FAIL').length;
      const wrongCommits = ran.filter((r) => r.wrongCommit).length;
      const avgMs =
        ran.length > 0
          ? Math.round((ran.reduce((a, b) => a + b.decisionTimeMs, 0) / ran.length) * 100) / 100
          : null;
      return {
        category: cat,
        total: tests.length,
        ranCount: ran.length,
        passedCount: passed,
        failCount: failed,
        passRate: ran.length > 0 ? Math.round((passed / ran.length) * 100) : null,
        wrongCommits,
        avgMs
      };
    });
  }, [results]);

  const visibleTests = useMemo(() => {
    return selectedCategory === 'ALL'
      ? ROBUSTNESS_TESTS
      : ROBUSTNESS_TESTS.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

  const activeResult = selectedTestId ? results[selectedTestId] : null;
  const activeTestCase = selectedTestId
    ? ROBUSTNESS_TESTS.find((t) => t.id === selectedTestId) ?? null
    : null;

  const totalRan = Object.keys(results).length;
  const totalPass = Object.values(results).filter((r) => r.status === 'PASS').length;
  const totalWrong = Object.values(results).filter((r) => r.wrongCommit).length;

  const statusTone = (st?: string) => {
    if (st === 'PASS') return 'text-[#36C994]';
    if (st === 'FAIL') return 'text-[#F16D78]';
    if (st === 'WARNING') return 'text-[#E8B45A]';
    return 'text-[#6F8098]';
  };

  return (
    <div className="space-y-6 animate-panel-enter">
      {/* Header Bar */}
      <div className="rounded-[16px] border border-[#202A38] bg-[#111720] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#EDF3FC]">
            Robustness Lab
          </h1>
          <p className="text-[13px] text-[#9FB0C6] mt-0.5">
            Scientific stress-testing across {ROBUSTNESS_CATEGORIES.length} adversarial intent
            categories — corrections, typos, Hinglish code-mix, negations, contradictions, repeated
            constraints, empty pools, and post-commit recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5">
          <span className="text-xs font-mono-tech text-[#9FB0C6] tabular-nums">
            {totalRan > 0
              ? `${totalPass}/${totalRan} passed · ${totalWrong} wrong commits`
              : `0/${ROBUSTNESS_TESTS.length} executed`}
          </span>
          <button
            type="button"
            onClick={onRunAll}
            className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run All Robustness Tests</span>
          </button>
        </div>
      </div>

      {/* 10 Category Testing Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {categorySummaries.map((cs) => {
          const isSelected = selectedCategory === cs.category;
          const hasFailure = cs.failCount > 0 || cs.wrongCommits > 0;
          return (
            <div
              key={cs.category}
              className={`rounded-[14px] border p-3.5 transition-all duration-150 ${
                isSelected
                  ? 'border-[#49D5E6]/70 bg-[#153740]/30'
                  : hasFailure
                    ? 'border-[#F16D78]/45 bg-[#111720]'
                    : 'border-[#202A38] bg-[#111720] hover:border-[#283445]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory(isSelected ? 'ALL' : cs.category)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-[12px] font-medium text-[#EDF3FC] truncate">
                    {cs.category}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2 font-mono-tech tabular-nums">
                    <span
                      className={`text-[22px] leading-none font-semibold ${
                        cs.passRate === null
                          ? 'text-[#6F8098]'
                          : cs.passRate === 100
                            ? 'text-[#36C994]'
                            : cs.passRate >= 50
                              ? 'text-[#E8B45A]'
                              : 'text-[#F16D78]'
                      }`}
                    >
                      {cs.passRate !== null ? `${cs.passRate}%` : '—'}
                    </span>
                    <span className="text-[11px] text-[#6F8098]">
                      {cs.passedCount}/{cs.ranCount || cs.total}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRunCategory(cs.category)}
                  className="p-1.5 rounded-[8px] border border-[#283445] bg-[#151D28] text-[#9FB0C6] hover:text-[#49D5E6] hover:border-[#49D5E6]/60 transition-colors"
                  aria-label={`Run ${cs.category} tests`}
                  title={`Run ${cs.category}`}
                >
                  <Play className="w-3 h-3" />
                </button>
              </div>
              <div className="mt-2.5 pt-2 border-t border-[#202A38] flex items-center justify-between text-[10.5px] font-mono-tech text-[#6F8098] tabular-nums">
                <span className={cs.failCount > 0 ? 'text-[#F16D78]' : undefined}>
                  Failed: {cs.failCount}
                </span>
                <span>{cs.avgMs !== null ? `${cs.avgMs}ms` : 'Not run'}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Split: Test Results Matrix + Behavioral Trace Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <Panel
          title={selectedCategory === 'ALL' ? `All Adversarial Cases (${ROBUSTNESS_TESTS.length})` : `${selectedCategory} Cases`}
          subtitle="Select any case to inspect full token, constraint, and guardrail behavior"
          rightSlot={
            selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="text-xs font-medium text-[#49D5E6] hover:text-[#8BE7F1]"
              >
                Show All Categories
              </button>
            )
          }
          className="xl:col-span-7"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#202A38] text-[#6F8098] font-mono-tech uppercase text-[10.5px]">
                  <th className="py-2.5 pr-3 font-medium">Case</th>
                  <th className="py-2.5 pr-3 font-medium">Category</th>
                  <th className="py-2.5 pr-3 font-medium">Status</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Latency</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202A38]">
                {visibleTests.map((tc) => {
                  const res = results[tc.id];
                  const isSelected = selectedTestId === tc.id;
                  const isProblem = res?.status === 'FAIL' || res?.status === 'WARNING';
                  return (
                    <tr
                      key={tc.id}
                      onClick={() => setSelectedTestId(tc.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#151D28]'
                          : isProblem
                            ? 'bg-[#F16D78]/[0.04] hover:bg-[#F16D78]/[0.08]'
                            : 'hover:bg-[#151D28]/60'
                      }`}
                    >
                      <td className="py-3 pr-3 max-w-[270px]">
                        <div className="font-medium text-[#EDF3FC] truncate">{tc.title}</div>
                        <div className="text-[11px] font-mono-tech text-[#6F8098] truncate mt-0.5">
                          "{tc.prompt}"
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-[11px] font-mono-tech text-[#9FB0C6] whitespace-nowrap">
                        {tc.category}
                      </td>
                      <td className={`py-3 pr-3 font-mono-tech font-semibold whitespace-nowrap ${statusTone(res?.status)}`}>
                        {res ? res.status : 'NOT RUN'}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono-tech text-[#9FB0C6] tabular-nums whitespace-nowrap">
                        {res ? `${res.decisionTimeMs.toFixed(2)}ms` : '—'}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRunSingle(tc.id);
                            setSelectedTestId(tc.id);
                          }}
                          className="px-2.5 py-1 rounded-[8px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/70 text-[11px] font-medium text-[#EDF3FC] transition-colors"
                        >
                          Run
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Behavioral Trace Inspector"
          subtitle="Root-cause analysis, parsed constraints, and candidate progression"
          className="xl:col-span-5"
        >
          {!activeTestCase ? (
            <div className="py-12 text-center">
              <ShieldAlert className="w-6 h-6 text-[#495668] mx-auto mb-2.5" />
              <p className="text-xs text-[#9FB0C6] max-w-xs mx-auto leading-relaxed">
                Select any adversarial test case on the left to inspect its streaming parse trace,
                candidate progression, and diagnostic root cause.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#202A38]">
                <div>
                  <div className="font-mono-tech text-[11px] text-[#6F8098]">
                    {activeTestCase.id} · {activeTestCase.category}
                  </div>
                  <div className="text-[14px] font-semibold text-[#EDF3FC] mt-0.5">
                    {activeTestCase.title}
                  </div>
                </div>
                <span className={`font-mono-tech font-semibold ${statusTone(activeResult?.status)}`}>
                  {activeResult ? activeResult.status : 'NOT RUN'}
                </span>
              </div>

              <div>
                <div className="text-[10.5px] font-mono-tech text-[#6F8098] uppercase mb-1.5">
                  Original Request
                </div>
                <div className="rounded-[10px] border border-[#202A38] bg-[#0B0F15] px-3.5 py-2.5 font-mono-tech text-[#EDF3FC]">
                  "{activeTestCase.prompt}"
                </div>
              </div>

              <div>
                <div className="text-[10.5px] font-mono-tech text-[#6F8098] uppercase mb-1">
                  Expected Behavior
                </div>
                <p className="text-[#9FB0C6] leading-relaxed">{activeTestCase.expectedBehavior}</p>
              </div>

              {!activeResult ? (
                <button
                  type="button"
                  onClick={() => onRunSingle(activeTestCase.id)}
                  className="px-4 py-2 rounded-[10px] bg-[#49D5E6] text-[#080B10] text-xs font-semibold hover:bg-[#8BE7F1] transition-colors"
                >
                  Execute Test Now
                </button>
              ) : (
                <>
                  <div>
                    <div className="text-[10.5px] font-mono-tech text-[#6F8098] uppercase mb-1.5">
                      Actual Engine Result
                    </div>
                    <div className="rounded-[10px] border border-[#202A38] bg-[#0B0F15] px-3.5 py-2.5 font-mono-tech text-[#EDF3FC]">
                      {activeResult.actualResult}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10.5px] font-mono-tech text-[#6F8098] uppercase mb-1.5">
                      Parsed Constraints
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono-tech">
                      {(['category', 'colour', 'size', 'budget', 'brand', 'other'] as SlotKey[]).map(
                        (k) => {
                          const s = activeResult.parsedConstraints[k];
                          return (
                            <div
                              key={k}
                              className="rounded-[10px] border border-[#202A38] bg-[#0B0F15] px-3 py-2"
                            >
                              <div className="text-[10px] text-[#6F8098] uppercase">{k}</div>
                              <div className="text-[#EDF3FC] truncate mt-0.5">
                                {s?.value ?? '—'}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10.5px] font-mono-tech text-[#6F8098] uppercase mb-1.5">
                      Candidate Progression & Decision Sequence
                    </div>
                    <div className="rounded-[10px] border border-[#202A38] bg-[#0B0F15] px-3.5 py-2.5 font-mono-tech text-[11px] text-[#9FB0C6] space-y-1">
                      <div>
                        Counts:{' '}
                        <span className="text-[#EDF3FC]">
                          {activeResult.candidateProgression.map((c) => c.count).join(' → ')}
                        </span>
                      </div>
                      <div>
                        Decisions:{' '}
                        <span className="text-[#49D5E6]">
                          {activeResult.decisionSequence.join(' → ')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {activeResult.rootCause && (
                    <div className="rounded-[10px] border border-[#E8B45A]/50 bg-[#E8B45A]/10 p-3.5 space-y-1">
                      <div className="font-mono-tech text-[11px] font-semibold text-[#E8B45A]">
                        ROOT CAUSE & SUGGESTED FIX
                      </div>
                      <p className="text-[#EDF3FC]">{activeResult.rootCause}</p>
                      {activeResult.suggestedFix && (
                        <p className="text-[#9FB0C6]">Fix: {activeResult.suggestedFix}</p>
                      )}
                    </div>
                  )}

                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadInSimulator(activeTestCase.prompt)}
                      className="px-3.5 py-2 rounded-[10px] border border-[#283445] bg-[#151D28] hover:border-[#49D5E6]/70 text-xs font-medium text-[#EDF3FC] transition-colors"
                    >
                      Open in Live Simulator
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
