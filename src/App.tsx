import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CATALOGUE_PRODUCTS } from './engine/catalogue';
import { DEFAULT_AGENT_CONFIG, PRESET_SCENARIOS, simulateFullStream } from './engine/agent';
import { runBenchmarkEvaluation } from './engine/benchmark';
import { ROBUSTNESS_TESTS, runAllRobustnessTests, runRobustnessTest } from './engine/robustness';
import {
  AgentConfig,
  BenchmarkRunResult,
  ExperimentRecord,
  NavigationPageId,
  RobustnessCategoryId,
  RobustnessTestResult,
  StreamStepResult
} from './engine/types';
import {
  BackendHealthInfo,
  createBackendSession,
  fetchBackendHealth,
  resetBackendSession,
  runBackendBenchmark,
  runBackendRobustness,
  streamPromptOnBackend,
  syncBackendConfig
} from './services/api';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { LiveSimulatorPage } from './pages/LiveSimulatorPage';
import { DecisionEnginePage } from './pages/DecisionEnginePage';
import { SearchIntelligencePage } from './pages/SearchIntelligencePage';
import { BenchmarkArenaPage } from './pages/BenchmarkArenaPage';
import { EvaluationReportsPage } from './pages/EvaluationReportsPage';
import { RobustnessLabPage } from './pages/RobustnessLabPage';
import { ExperimentsPage } from './pages/ExperimentsPage';
import { CatalogueExplorerPage } from './pages/CatalogueExplorerPage';
import { AgentConfigPage } from './pages/AgentConfigPage';
import { SystemHealthPage } from './pages/SystemHealthPage';
import { DocumentationPage } from './pages/DocumentationPage';

export default function App() {
  const [activePage, setActivePage] = useState<NavigationPageId>('command-center');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [judgeMode, setJudgeMode] = useState(false);

  // Active AgentX Policy Configuration (synced with backend /api/config)
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG);

  // Backend connectivity & isolated session state
  const [backendHealth, setBackendHealth] = useState<BackendHealthInfo | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lastApiLatencyMs, setLastApiLatencyMs] = useState<number | null>(null);

  // Live Simulator state
  const [promptText, setPromptText] = useState<string>(PRESET_SCENARIOS[0].prompt);
  const [streamSteps, setStreamSteps] = useState<StreamStepResult[]>(() =>
    simulateFullStream(PRESET_SCENARIOS[0].prompt, DEFAULT_AGENT_CONFIG, CATALOGUE_PRODUCTS)
  );
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(450);

  // Evaluation, Robustness & Experiment Vault state (starts strictly honest — unevaluated)
  const [selectedDataset, setSelectedDataset] = useState<'full' | 'standard' | 'adversarial'>('full');
  const [latestBenchmark, setLatestBenchmark] = useState<BenchmarkRunResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [robustnessResults, setRobustnessResults] = useState<Record<string, RobustnessTestResult>>({});
  const [experiments, setExperiments] = useState<ExperimentRecord[]>([]);
  const [runtimeErrors, setRuntimeErrors] = useState<string[]>([]);

  const streamReqSeqRef = useRef(0);

  const refreshHealth = useCallback(async () => {
    const info = await fetchBackendHealth();
    setBackendHealth(info);
    if (info.measuredRoundTripMs !== null) {
      setLastApiLatencyMs(info.measuredRoundTripMs);
    }
    return info;
  }, []);

  // Initialize live backend health check & isolated AgentSession on mount
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const info = await fetchBackendHealth(controller.signal);
      if (controller.signal.aborted) return;
      setBackendHealth(info);
      if (info.measuredRoundTripMs !== null) {
        setLastApiLatencyMs(info.measuredRoundTripMs);
      }
      if (info.connected) {
        try {
          const { sessionId: createdId, roundTripMs } = await createBackendSession(
            DEFAULT_AGENT_CONFIG,
            controller.signal
          );
          if (!controller.signal.aborted) {
            setSessionId(createdId);
            setLastApiLatencyMs(roundTripMs);
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            const msg = err instanceof Error ? err.message : String(err);
            setRuntimeErrors((prev) => [...prev.slice(-19), `Session init error: ${msg}`]);
          }
        }
      }
    })();
    return () => controller.abort();
  }, []);

  // Stream prompt through backend AgentSession (with AbortController & sequence protection against stale responses)
  useEffect(() => {
    const seq = ++streamReqSeqRef.current;
    const controller = new AbortController();

    // Always keep immediate deterministic state synced locally first so playback never stutters
    try {
      const localSteps = simulateFullStream(promptText, config, CATALOGUE_PRODUCTS);
      setStreamSteps(localSteps);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRuntimeErrors((prev) => [...prev.slice(-19), `Simulator error: ${msg}`]);
      setStreamSteps([]);
      return;
    }

    if (!sessionId || !backendHealth?.connected) {
      return () => controller.abort();
    }

    (async () => {
      try {
        const { steps, roundTripMs } = await streamPromptOnBackend(
          sessionId,
          promptText,
          config,
          controller.signal
        );
        if (controller.signal.aborted || seq !== streamReqSeqRef.current) return;
        setStreamSteps(steps);
        setLastApiLatencyMs(roundTripMs);
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        // If session expired (404), transparently create a fresh session on next sync
        if (msg.toLowerCase().includes('not found')) {
          try {
            const { sessionId: newId } = await createBackendSession(config, controller.signal);
            if (!controller.signal.aborted) setSessionId(newId);
          } catch {
            // keep local deterministic steps
          }
        } else {
          setRuntimeErrors((prev) => [...prev.slice(-19), `Backend stream sync: ${msg}`]);
        }
      }
    })();

    return () => controller.abort();
  }, [promptText, config, sessionId, backendHealth?.connected]);

  // Keep currentStepIdx within bounds when prompt shrinks
  useEffect(() => {
    if (currentStepIdx >= streamSteps.length) {
      setCurrentStepIdx(streamSteps.length - 1);
    }
  }, [streamSteps.length, currentStepIdx]);

  // Word-by-word playback loop
  useEffect(() => {
    if (!isPlaying) return;
    if (streamSteps.length === 0) {
      setIsPlaying(false);
      return;
    }
    if (currentStepIdx >= streamSteps.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setCurrentStepIdx((prev) => Math.min(streamSteps.length - 1, prev + 1));
    }, speedMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStepIdx, streamSteps.length, speedMs]);

  // Keyboard shortcut Shift+J to toggle Judge Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setJudgeMode((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Scroll to top when navigating between pages
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activePage]);

  const activeStep =
    currentStepIdx >= 0 && currentStepIdx < streamSteps.length
      ? streamSteps[currentStepIdx]
      : null;

  const handleUpdateConfig = useCallback(
    (next: AgentConfig) => {
      setConfig(next);
      if (backendHealth?.connected) {
        syncBackendConfig(next).catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          setRuntimeErrors((prev) => [...prev.slice(-19), `Config sync error: ${msg}`]);
        });
      }
    },
    [backendHealth?.connected]
  );

  const handleChangePromptText = useCallback((nextText: string) => {
    setPromptText(nextText);
    setCurrentStepIdx(0);
    setIsPlaying(false);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (streamSteps.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentStepIdx >= streamSteps.length - 1 || currentStepIdx < 0) {
        setCurrentStepIdx(0);
      }
      setIsPlaying(true);
    }
  }, [isPlaying, currentStepIdx, streamSteps.length]);

  const handleResetStream = useCallback(() => {
    setIsPlaying(false);
    setCurrentStepIdx(-1);
    if (sessionId && backendHealth?.connected) {
      resetBackendSession(sessionId, config).catch(() => {});
    }
  }, [sessionId, backendHealth?.connected, config]);

  const handleReplayStream = useCallback(() => {
    if (streamSteps.length === 0) return;
    setCurrentStepIdx(0);
    setIsPlaying(true);
  }, [streamSteps.length]);

  const handleInjectCorrection = useCallback(
    (snippet: string) => {
      const baseTokens =
        currentStepIdx >= 0 && currentStepIdx < streamSteps.length
          ? streamSteps[currentStepIdx].receivedTokens.join(' ')
          : promptText.trim();
      const updated = `${baseTokens} ${snippet}`.trim();
      const nextStepStart = currentStepIdx >= 0 ? currentStepIdx + 1 : 0;
      setPromptText(updated);
      setCurrentStepIdx(nextStepStart);
      setIsPlaying(true);
    },
    [currentStepIdx, streamSteps, promptText]
  );

  const handleRunBenchmark = useCallback(
    async (dataset: 'full' | 'standard' | 'adversarial' = selectedDataset, customName?: string) => {
      setIsEvaluating(true);
      try {
        let result: BenchmarkRunResult;
        if (backendHealth?.connected) {
          const { benchmark, roundTripMs } = await runBackendBenchmark(config, dataset);
          result = benchmark;
          setLastApiLatencyMs(roundTripMs);
        } else {
          result = runBenchmarkEvaluation(config, dataset);
        }
        setLatestBenchmark(result);

        // Automatically record evaluated run in Experiment Vault
        setExperiments((prev) => {
          const nextVer = `v${prev.length + 1}.0`;
          const rec: ExperimentRecord = {
            id: result.id,
            version: nextVer,
            name: customName ?? config.name,
            dataset,
            createdAt: result.timestamp,
            config: { ...config },
            benchmark: result,
            status: 'EVALUATED'
          };
          return [rec, ...prev];
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setRuntimeErrors((prev) => [...prev.slice(-19), `Evaluation error: ${msg}`]);
      } finally {
        setIsEvaluating(false);
      }
    },
    [config, selectedDataset, backendHealth?.connected]
  );

  const handleSaveExperimentConfig = useCallback(
    (experimentName: string) => {
      setExperiments((prev) => {
        const nextVer = `v${prev.length + 1}.0`;
        const rec: ExperimentRecord = {
          id: `CFG-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          version: nextVer,
          name: experimentName,
          dataset: selectedDataset,
          createdAt: new Date().toISOString(),
          config: { ...config, name: experimentName },
          benchmark: null,
          status: 'SAVED CONFIG'
        };
        return [rec, ...prev];
      });
    },
    [config, selectedDataset]
  );

  const handleRunAllRobustness = useCallback(async () => {
    try {
      let all: RobustnessTestResult[];
      if (backendHealth?.connected) {
        const { results, roundTripMs } = await runBackendRobustness(config);
        all = results;
        setLastApiLatencyMs(roundTripMs);
      } else {
        all = runAllRobustnessTests(config);
      }
      const map: Record<string, RobustnessTestResult> = {};
      for (const r of all) map[r.testId] = r;
      setRobustnessResults(map);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRuntimeErrors((prev) => [...prev.slice(-19), `Robustness suite error: ${msg}`]);
    }
  }, [config, backendHealth?.connected]);

  const handleRunCategoryRobustness = useCallback(
    async (cat: RobustnessCategoryId) => {
      try {
        let subsetResults: RobustnessTestResult[];
        if (backendHealth?.connected) {
          const { results, roundTripMs } = await runBackendRobustness(config, { category: cat });
          subsetResults = results;
          setLastApiLatencyMs(roundTripMs);
        } else {
          subsetResults = ROBUSTNESS_TESTS.filter((t) => t.category === cat).map((tc) =>
            runRobustnessTest(tc, config)
          );
        }
        setRobustnessResults((prev) => {
          const next = { ...prev };
          for (const r of subsetResults) next[r.testId] = r;
          return next;
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setRuntimeErrors((prev) => [...prev.slice(-19), `Robustness category error: ${msg}`]);
      }
    },
    [config, backendHealth?.connected]
  );

  const handleRunSingleRobustness = useCallback(
    async (testId: string) => {
      try {
        let singleResult: RobustnessTestResult | null = null;
        if (backendHealth?.connected) {
          const { results, roundTripMs } = await runBackendRobustness(config, { testId });
          singleResult = results[0] ?? null;
          setLastApiLatencyMs(roundTripMs);
        } else {
          const tc = ROBUSTNESS_TESTS.find((t) => t.id === testId);
          if (tc) singleResult = runRobustnessTest(tc, config);
        }
        if (singleResult) {
          setRobustnessResults((prev) => ({ ...prev, [testId]: singleResult! }));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setRuntimeErrors((prev) => [...prev.slice(-19), `Robustness test error: ${msg}`]);
      }
    },
    [config, backendHealth?.connected]
  );

  const handleLoadInSimulator = useCallback((prompt: string) => {
    setPromptText(prompt);
    setCurrentStepIdx(0);
    setIsPlaying(true);
    setActivePage('live-simulator');
  }, []);

  const handleRestoreConfig = useCallback(
    (exp: ExperimentRecord) => {
      handleUpdateConfig({ ...exp.config });
      if (exp.benchmark) {
        setLatestBenchmark(exp.benchmark);
      }
    },
    [handleUpdateConfig]
  );

  const handleDuplicateExperiment = useCallback((exp: ExperimentRecord) => {
    setExperiments((prev) => {
      const nextVer = `v${prev.length + 1}.0`;
      const clone: ExperimentRecord = {
        ...exp,
        id: `DUP-${Date.now().toString(36).toUpperCase().slice(-5)}`,
        version: nextVer,
        name: `${exp.name} (Copy)`,
        createdAt: new Date().toISOString(),
        config: { ...exp.config, name: `${exp.name} (Copy)` }
      };
      return [clone, ...prev];
    });
  }, []);

  const handleToggleJudgeMode = useCallback(() => {
    setJudgeMode((prev) => {
      const next = !prev;
      if (next && activePage !== 'live-simulator' && activePage !== 'benchmark-arena') {
        setActivePage('live-simulator');
      }
      return next;
    });
  }, [activePage]);

  const activeExperimentId = latestBenchmark?.id ?? config.id.toUpperCase();

  return (
    <div className="min-h-screen bg-[#080B10] text-[#EDF3FC] flex">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        judgeMode={judgeMode}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen bg-[#0B0F15]">
        <TopBar
          activePage={activePage}
          activeExperimentId={activeExperimentId}
          judgeMode={judgeMode}
          onToggleJudgeMode={handleToggleJudgeMode}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActivePage}
          isSimStreaming={isPlaying}
          backendConnected={Boolean(backendHealth?.connected)}
          activeQuerySummary={
            activeStep
              ? {
                  query: activeStep.receivedTokens.join(' '),
                  decision: activeStep.decision,
                  candidateCount: activeStep.candidateCount
                }
              : null
          }
        />

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-7 max-w-[1640px] w-full mx-auto">
          {activePage === 'command-center' && (
            <CommandCenterPage
              latestBenchmark={latestBenchmark}
              activeStep={activeStep}
              streamSteps={streamSteps}
              currentStepIdx={currentStepIdx}
              experiments={experiments}
              totalCatalogueCount={CATALOGUE_PRODUCTS.length}
              recentEvents={activeStep?.events ?? []}
              onNavigate={setActivePage}
              onLoadInSimulator={handleLoadInSimulator}
              onRunEvaluation={() => handleRunBenchmark(selectedDataset)}
              isEvaluating={isEvaluating}
              judgeMode={judgeMode}
            />
          )}

          {activePage === 'live-simulator' && (
            <LiveSimulatorPage
              promptText={promptText}
              onChangePromptText={handleChangePromptText}
              steps={streamSteps}
              currentStepIdx={currentStepIdx}
              onSelectStepIdx={(idx) => {
                setIsPlaying(false);
                setCurrentStepIdx(idx);
              }}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              onReset={handleResetStream}
              onReplay={handleReplayStream}
              speedMs={speedMs}
              onChangeSpeedMs={setSpeedMs}
              onInjectCorrection={handleInjectCorrection}
              totalCatalogueCount={CATALOGUE_PRODUCTS.length}
              judgeMode={judgeMode}
              latestBenchmark={latestBenchmark}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'decision-engine' && (
            <DecisionEnginePage
              steps={streamSteps}
              activeStepIdx={currentStepIdx}
              config={config}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'search-intelligence' && (
            <SearchIntelligencePage
              steps={streamSteps}
              activeStepIdx={currentStepIdx}
              config={config}
              onUpdateConfig={handleUpdateConfig}
              latestBenchmark={latestBenchmark}
              backendConnected={Boolean(backendHealth?.connected)}
            />
          )}

          {activePage === 'benchmark-arena' && (
            <BenchmarkArenaPage
              benchmark={latestBenchmark}
              selectedDataset={selectedDataset}
              onSelectDataset={setSelectedDataset}
              onRunBenchmark={(ds) => handleRunBenchmark(ds)}
              isEvaluating={isEvaluating}
            />
          )}

          {activePage === 'evaluation-reports' && (
            <EvaluationReportsPage
              benchmark={latestBenchmark}
              onRunEvaluation={() => handleRunBenchmark(selectedDataset)}
              onLoadInSimulator={handleLoadInSimulator}
            />
          )}

          {activePage === 'robustness-lab' && (
            <RobustnessLabPage
              results={robustnessResults}
              onRunAll={handleRunAllRobustness}
              onRunCategory={handleRunCategoryRobustness}
              onRunSingle={handleRunSingleRobustness}
              onLoadInSimulator={handleLoadInSimulator}
            />
          )}

          {activePage === 'experiments' && (
            <ExperimentsPage
              experiments={experiments}
              onRestoreConfig={handleRestoreConfig}
              onDuplicateExperiment={handleDuplicateExperiment}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'catalogue-explorer' && (
            <CatalogueExplorerPage products={CATALOGUE_PRODUCTS} />
          )}

          {activePage === 'agent-configuration' && (
            <AgentConfigPage
              config={config}
              onUpdateConfig={handleUpdateConfig}
              onSaveExperimentConfig={handleSaveExperimentConfig}
              onRunExperiment={(expName) => handleRunBenchmark(selectedDataset, expName)}
            />
          )}

          {activePage === 'system-health' && (
            <SystemHealthPage
              activeStep={activeStep}
              latestBenchmark={latestBenchmark}
              runtimeErrors={runtimeErrors}
              backendHealth={backendHealth}
              sessionId={sessionId}
              lastApiLatencyMs={lastApiLatencyMs}
              onRefreshHealth={refreshHealth}
            />
          )}

          {activePage === 'documentation' && <DocumentationPage onNavigate={setActivePage} />}
        </main>
      </div>
    </div>
  );
}
