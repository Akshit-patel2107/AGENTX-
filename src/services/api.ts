import { BudgetExperimentPoint } from '../engine/benchmark';
import {
  AgentConfig,
  BenchmarkRunResult,
  RobustnessCategoryId,
  RobustnessTestResult,
  StreamStepResult
} from '../engine/types';

export interface BackendHealthInfo {
  connected: boolean;
  status: string;
  engine: string;
  uptimeSeconds: number;
  catalogueCount: number;
  activeSessions: number;
  totalApiRequests: number;
  artifactsAvailable: string[];
  measuredRoundTripMs: number | null;
  checkedAt: string;
  error?: string;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit
): Promise<{ data: T; roundTripMs: number }> {
  const start = performance.now();
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options
  });
  const roundTripMs = Math.round((performance.now() - start) * 100) / 100;
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) errMsg = body.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errMsg);
  }
  const data = (await res.json()) as T;
  return { data, roundTripMs };
}

export async function fetchBackendHealth(signal?: AbortSignal): Promise<BackendHealthInfo> {
  try {
    const { data, roundTripMs } = await requestJson<{
      status: string;
      engine: string;
      uptimeSeconds: number;
      catalogueCount: number;
      activeSessions: number;
      totalApiRequests: number;
      artifactsAvailable: string[];
      timestamp: string;
    }>('/api/health', { method: 'GET', signal });

    return {
      connected: data.status === 'ok',
      status: data.status,
      engine: data.engine,
      uptimeSeconds: data.uptimeSeconds,
      catalogueCount: data.catalogueCount,
      activeSessions: data.activeSessions,
      totalApiRequests: data.totalApiRequests,
      artifactsAvailable: data.artifactsAvailable ?? [],
      measuredRoundTripMs: roundTripMs,
      checkedAt: data.timestamp
    };
  } catch (err) {
    return {
      connected: false,
      status: 'unreachable',
      engine: 'Local Fallback Engine',
      uptimeSeconds: 0,
      catalogueCount: 0,
      activeSessions: 0,
      totalApiRequests: 0,
      artifactsAvailable: [],
      measuredRoundTripMs: null,
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Unable to reach backend API'
    };
  }
}

export async function createBackendSession(
  config: AgentConfig,
  signal?: AbortSignal
): Promise<{ sessionId: string; roundTripMs: number }> {
  const { data, roundTripMs } = await requestJson<{ sessionId: string }>('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ config }),
    signal
  });
  return { sessionId: data.sessionId, roundTripMs };
}

export async function streamPromptOnBackend(
  sessionId: string,
  prompt: string,
  config: AgentConfig,
  signal?: AbortSignal
): Promise<{ steps: StreamStepResult[]; serverDurationMs: number; roundTripMs: number }> {
  const { data, roundTripMs } = await requestJson<{
    steps: StreamStepResult[];
    serverDurationMs: number;
  }>(`/api/sessions/${encodeURIComponent(sessionId)}/stream`, {
    method: 'POST',
    body: JSON.stringify({ prompt, config }),
    signal
  });
  return {
    steps: data.steps,
    serverDurationMs: data.serverDurationMs,
    roundTripMs
  };
}

export async function resetBackendSession(
  sessionId: string,
  config: AgentConfig
): Promise<void> {
  await requestJson(`/api/sessions/${encodeURIComponent(sessionId)}/reset`, {
    method: 'POST',
    body: JSON.stringify({ config })
  });
}

export async function syncBackendConfig(config: AgentConfig): Promise<AgentConfig> {
  const { data } = await requestJson<{ config: AgentConfig }>('/api/config', {
    method: 'PUT',
    body: JSON.stringify({ config })
  });
  return data.config;
}

export async function runBackendBenchmark(
  config: AgentConfig,
  dataset: 'full' | 'standard' | 'adversarial'
): Promise<{ benchmark: BenchmarkRunResult; roundTripMs: number }> {
  const { data, roundTripMs } = await requestJson<{ benchmark: BenchmarkRunResult }>(
    '/api/evaluate',
    {
      method: 'POST',
      body: JSON.stringify({ config, dataset })
    }
  );
  return { benchmark: data.benchmark, roundTripMs };
}

export async function runBackendBudgetSweep(
  config: AgentConfig
): Promise<{ points: BudgetExperimentPoint[]; roundTripMs: number }> {
  const { data, roundTripMs } = await requestJson<{ points: BudgetExperimentPoint[] }>(
    '/api/evaluate/budget-sweep',
    {
      method: 'POST',
      body: JSON.stringify({ config })
    }
  );
  return { points: data.points, roundTripMs };
}

export async function runBackendRobustness(
  config: AgentConfig,
  options?: { category?: RobustnessCategoryId; testId?: string }
): Promise<{ results: RobustnessTestResult[]; roundTripMs: number }> {
  const { data, roundTripMs } = await requestJson<{ results: RobustnessTestResult[] }>(
    '/api/robustness',
    {
      method: 'POST',
      body: JSON.stringify({
        config,
        ...(options?.category ? { category: options.category } : {}),
        ...(options?.testId ? { testId: options.testId } : {})
      })
    }
  );
  return { results: data.results, roundTripMs };
}
