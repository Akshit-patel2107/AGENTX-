import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  AgentSession,
  DEFAULT_AGENT_CONFIG,
  PRESET_SCENARIOS
} from './src/engine/agent';
import { runBenchmarkEvaluation, runSearchBudgetSweep } from './src/engine/benchmark';
import { CATALOGUE_PRODUCTS, analyzeCatalogueQuality } from './src/engine/catalogue';
import {
  ROBUSTNESS_CATEGORIES,
  ROBUSTNESS_TESTS,
  runAllRobustnessTests,
  runRobustnessTest
} from './src/engine/robustness';
import {
  AgentConfig,
  BenchmarkRunResult,
  RobustnessCategoryId,
  RobustnessTestResult
} from './src/engine/types';

const PORT = Number(process.env.PORT) || 3000;
const MAX_SESSIONS = 200;
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;
const ALLOWED_DATASETS = new Set(['full', 'standard', 'adversarial'] as const);
const ALLOWED_ROBUSTNESS_CATEGORIES = new Set<string>(ROBUSTNESS_CATEGORIES);

const serverStartedAt = Date.now();
let activeDefaultConfig: AgentConfig = { ...DEFAULT_AGENT_CONFIG };
let latestBenchmarkMetrics: BenchmarkRunResult | null = null;
let latestRobustnessSummary: {
  timestamp: string;
  total: number;
  passed: number;
  wrongCommits: number;
} | null = null;
let totalApiRequests = 0;

// Bounded LRU session store preventing unbounded memory growth
const sessions = new Map<string, { session: AgentSession; lastAccessedAt: number }>();

function touchSession(sessionId: string): AgentSession | null {
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  entry.lastAccessedAt = Date.now();
  sessions.delete(sessionId);
  sessions.set(sessionId, entry);
  return entry.session;
}

function createOrEvictSession(config: AgentConfig): { sessionId: string; session: AgentSession } {
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  const sessionId = `ax_${crypto.randomBytes(6).toString('hex')}`;
  const session = new AgentSession(sessionId, config, CATALOGUE_PRODUCTS);
  sessions.set(sessionId, { session, lastAccessedAt: Date.now() });
  return { sessionId, session };
}

function clampNumber(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeConfig(raw: unknown, base: AgentConfig = activeDefaultConfig): AgentConfig {
  if (!raw || typeof raw !== 'object') return { ...base };
  const input = raw as Record<string, unknown>;
  const safeName =
    typeof input.name === 'string' && input.name.trim().length > 0
      ? input.name.trim().slice(0, 80)
      : base.name;
  const safeId =
    typeof input.id === 'string' && /^[a-zA-Z0-9_-]{2,40}$/.test(input.id.trim())
      ? input.id.trim()
      : base.id;

  return {
    id: safeId,
    name: safeName,
    typoTolerance: typeof input.typoTolerance === 'boolean' ? input.typoTolerance : base.typoTolerance,
    fuzzyMatchThreshold: clampNumber(input.fuzzyMatchThreshold, base.fuzzyMatchThreshold, 0.5, 0.99),
    hinglishNormalization:
      typeof input.hinglishNormalization === 'boolean'
        ? input.hinglishNormalization
        : base.hinglishNormalization,
    strictNegation: typeof input.strictNegation === 'boolean' ? input.strictNegation : base.strictNegation,
    commitConfidenceThreshold: clampNumber(
      input.commitConfidenceThreshold,
      base.commitConfidenceThreshold,
      0.5,
      0.99
    ),
    minStabilityTokens: Math.round(clampNumber(input.minStabilityTokens, base.minStabilityTokens, 1, 5)),
    correctionLockoutTokens: Math.round(
      clampNumber(input.correctionLockoutTokens, base.correctionLockoutTokens, 0, 5)
    ),
    requireUniqueOrTopMargin:
      typeof input.requireUniqueOrTopMargin === 'boolean'
        ? input.requireUniqueOrTopMargin
        : base.requireUniqueOrTopMargin,
    maxSearchesPerRequest: Math.round(
      clampNumber(input.maxSearchesPerRequest, base.maxSearchesPerRequest, 1, 10)
    ),
    searchInfoGainThreshold: clampNumber(
      input.searchInfoGainThreshold,
      base.searchInfoGainThreshold,
      0.05,
      0.8
    ),
    enableSearchCache:
      typeof input.enableSearchCache === 'boolean' ? input.enableSearchCache : base.enableSearchCache
  };
}

function validateSessionId(req: Request, res: Response): string | null {
  const id = req.params.id;
  if (!id || !SESSION_ID_RE.test(id)) {
    res.status(400).json({ error: 'Invalid session ID format.' });
    return null;
  }
  return id;
}

function listAvailableArtifacts(): string[] {
  const outDir = path.resolve(process.cwd(), 'outputs');
  if (!fs.existsSync(outDir)) return [];
  return fs
    .readdirSync(outDir)
    .filter((f) => /\.(json|csv|md)$/.test(f))
    .sort();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Basic request counter + lightweight security headers for API routes
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    totalApiRequests++;
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // 1. Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    const quality = analyzeCatalogueQuality(CATALOGUE_PRODUCTS);
    res.json({
      status: 'ok',
      engine: 'AgentX Anticipatory Commerce Intelligence (Node/Express)',
      nodeVersion: process.version,
      uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
      catalogueCount: quality.totalProducts,
      activeSessions: sessions.size,
      maxSessions: MAX_SESSIONS,
      totalApiRequests,
      artifactsAvailable: listAvailableArtifacts(),
      timestamp: new Date().toISOString()
    });
  });

  // 2. Catalogue & Diagnostics
  app.get('/api/catalogue', (_req: Request, res: Response) => {
    res.json({
      products: CATALOGUE_PRODUCTS,
      diagnostics: analyzeCatalogueQuality(CATALOGUE_PRODUCTS),
      presets: PRESET_SCENARIOS
    });
  });

  // 3. Config GET / PUT
  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({ config: activeDefaultConfig });
  });

  app.put('/api/config', (req: Request, res: Response) => {
    activeDefaultConfig = sanitizeConfig(req.body?.config ?? req.body, activeDefaultConfig);
    res.json({ config: activeDefaultConfig });
  });

  // 4. Create isolated AgentSession
  app.post('/api/sessions', (req: Request, res: Response) => {
    const cfg = sanitizeConfig(req.body?.config, activeDefaultConfig);
    const { sessionId, session } = createOrEvictSession(cfg);
    res.status(201).json({
      sessionId,
      state: session.getState()
    });
  });

  // 5. Inspect session
  app.get('/api/sessions/:id', (req: Request, res: Response) => {
    const id = validateSessionId(req, res);
    if (!id) return;
    const session = touchSession(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    res.json({ state: session.getState() });
  });

  // 6. Stream single token
  app.post('/api/sessions/:id/token', (req: Request, res: Response) => {
    const id = validateSessionId(req, res);
    if (!id) return;
    const session = touchSession(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    const rawToken = req.body?.token;
    if (typeof rawToken !== 'string' || !rawToken.trim() || rawToken.trim().length > 64) {
      res.status(400).json({ error: 'token must be a non-empty string (max 64 chars).' });
      return;
    }
    if (req.body?.config) {
      session.updateConfig(sanitizeConfig(req.body.config, activeDefaultConfig));
    }
    const step = session.processToken(rawToken.trim());
    res.json({
      sessionId: id,
      step,
      state: session.getState()
    });
  });

  // 7. Stream full prompt token-by-token inside isolated session
  app.post('/api/sessions/:id/stream', (req: Request, res: Response) => {
    const id = validateSessionId(req, res);
    if (!id) return;
    const session = touchSession(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    const prompt = req.body?.prompt;
    if (typeof prompt !== 'string' || prompt.length > 500) {
      res.status(400).json({ error: 'prompt must be a string up to 500 characters.' });
      return;
    }
    if (req.body?.config) {
      session.updateConfig(sanitizeConfig(req.body.config, activeDefaultConfig));
    }
    const t0 = performance.now();
    const steps = session.loadPrompt(prompt);
    const serverDurationMs = Math.round((performance.now() - t0) * 100) / 100;
    res.json({
      sessionId: id,
      steps,
      stepCount: steps.length,
      serverDurationMs
    });
  });

  // 8. Reset session cleanly
  app.post('/api/sessions/:id/reset', (req: Request, res: Response) => {
    const id = validateSessionId(req, res);
    if (!id) return;
    const session = touchSession(id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    if (req.body?.config) {
      session.updateConfig(sanitizeConfig(req.body.config, activeDefaultConfig));
    }
    session.reset();
    res.json({ sessionId: id, state: session.getState() });
  });

  // 9. Run real benchmark evaluation (AgentX vs Baseline)
  app.post('/api/evaluate', (req: Request, res: Response) => {
    const rawDataset = req.body?.dataset ?? 'full';
    if (typeof rawDataset !== 'string' || !ALLOWED_DATASETS.has(rawDataset as 'full' | 'standard' | 'adversarial')) {
      res.status(400).json({ error: 'dataset must be one of: full, standard, adversarial.' });
      return;
    }
    const cfg = sanitizeConfig(req.body?.config, activeDefaultConfig);
    const result = runBenchmarkEvaluation(cfg, rawDataset as 'full' | 'standard' | 'adversarial');
    latestBenchmarkMetrics = result;
    res.json({ benchmark: result });
  });

  // 10. Search budget trade-off sweep
  app.post('/api/evaluate/budget-sweep', (req: Request, res: Response) => {
    const cfg = sanitizeConfig(req.body?.config, activeDefaultConfig);
    const points = runSearchBudgetSweep(cfg);
    res.json({ points });
  });

  // 11. Adversarial robustness suite (all / category / single)
  app.post('/api/robustness', (req: Request, res: Response) => {
    const cfg = sanitizeConfig(req.body?.config, activeDefaultConfig);
    const testId = req.body?.testId;
    const category = req.body?.category;

    let results: RobustnessTestResult[] = [];
    if (typeof testId === 'string' && testId.trim()) {
      const tc = ROBUSTNESS_TESTS.find((t) => t.id === testId.trim());
      if (!tc) {
        res.status(404).json({ error: 'Robustness test ID not found.' });
        return;
      }
      results = [runRobustnessTest(tc, cfg)];
    } else if (typeof category === 'string' && category.trim()) {
      if (!ALLOWED_ROBUSTNESS_CATEGORIES.has(category.trim())) {
        res.status(400).json({ error: 'Unknown robustness category.' });
        return;
      }
      const subset = ROBUSTNESS_TESTS.filter(
        (t) => t.category === (category.trim() as RobustnessCategoryId)
      );
      results = subset.map((tc) => runRobustnessTest(tc, cfg));
    } else {
      results = runAllRobustnessTests(cfg);
      latestRobustnessSummary = {
        timestamp: new Date().toISOString(),
        total: results.length,
        passed: results.filter((r) => r.status === 'PASS').length,
        wrongCommits: results.filter((r) => r.wrongCommit).length
      };
    }

    res.json({
      total: results.length,
      passed: results.filter((r) => r.status === 'PASS').length,
      wrongCommits: results.filter((r) => r.wrongCommit).length,
      results
    });
  });

  // 12. Aggregated real telemetry & latest metrics
  app.get('/api/metrics', (_req: Request, res: Response) => {
    res.json({
      uptimeSeconds: Math.floor((Date.now() - serverStartedAt) / 1000),
      activeSessions: sessions.size,
      totalApiRequests,
      latestBenchmark: latestBenchmarkMetrics,
      latestRobustness: latestRobustnessSummary,
      artifactsAvailable: listAvailableArtifacts()
    });
  });

  // Clean JSON 404 for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // JSON error handler — never expose internal stack traces
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const isSyntaxErr =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;
    if (isSyntaxErr) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    console.error('[AgentX API Error]', err instanceof Error ? err.message : String(err));
    res.status(500).json({ error: 'Internal server error processing request.' });
  });

  // Frontend serving: Vite middleware in development, static dist/ in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AgentX] Full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[AgentX] Failed to start server:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
