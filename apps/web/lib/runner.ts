import { BmadOrchestrator } from '@geo/bmad';
import { crawl } from '@geo/crawler';
import { runAudit } from '@geo/geo-audit';
import { LlmRouter, type RouterConfig } from '@geo/llm';
import {
  aggregateScore,
  type AuditReport,
  type LlmProvider,
  uid,
} from '@geo/shared';
import { saveReport, updateReport } from './store';

function buildRouterConfig(): RouterConfig {
  const byRole: Record<string, LlmProvider> = {};
  for (const role of [
    'geo-analyst',
    'content-strategist',
    'schema-architect',
    'technical-auditor',
    'eeat-specialist',
    'citability-expert',
  ]) {
    const key = `GEO_LLM_${role.replaceAll('-', '_').toUpperCase()}`;
    const v = process.env[key] as LlmProvider | undefined;
    if (v) byRole[role] = v;
  }

  const cfg: RouterConfig = {
    default: (process.env.GEO_LLM_DEFAULT as LlmProvider) || 'anthropic',
    byRole,
  };
  if (process.env.ANTHROPIC_API_KEY) {
    cfg.anthropic = {
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL,
    };
  }
  if (process.env.OPENAI_API_KEY) {
    cfg.openai = { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL };
  }
  if (process.env.GOOGLE_API_KEY) {
    cfg.gemini = { apiKey: process.env.GOOGLE_API_KEY, model: process.env.GEMINI_MODEL };
  }
  return cfg;
}

export async function launchAudit(rootUrl: string): Promise<AuditReport> {
  const id = uid('audit');
  const createdAt = new Date().toISOString();

  const initial: AuditReport = {
    id,
    rootUrl,
    status: 'queued',
    createdAt,
    fingerprint: {
      kind: 'unknown',
      wordpress: { detected: false, version: null, restApi: null, generator: null, theme: null },
      framework: null,
      cdn: null,
      server: null,
    },
    score: { overall: 0, grade: 'F', categories: [] },
    checks: [],
    recommendations: [],
    errors: [],
  };
  await saveReport(initial);

  // Lanzar en background (no bloquear la respuesta HTTP)
  void runAuditPipeline(id, rootUrl).catch(async (err) => {
    await updateReport(id, (r) => ({
      ...r,
      status: 'failed',
      errors: [...r.errors, { stage: 'pipeline', message: (err as Error).message }],
      finishedAt: new Date().toISOString(),
    }));
  });

  return initial;
}

async function runAuditPipeline(id: string, rootUrl: string): Promise<void> {
  const startedAt = new Date().toISOString();
  await updateReport(id, (r) => ({ ...r, status: 'crawling', startedAt }));

  const maxPages = Number.parseInt(process.env.GEO_CRAWLER_MAX_PAGES ?? '10', 10);
  const userAgent = process.env.GEO_CRAWLER_USER_AGENT;
  const timeoutMs = Number.parseInt(process.env.GEO_CRAWLER_TIMEOUT_MS ?? '20000', 10);

  const crawlOpts: Record<string, unknown> = { maxPages, timeoutMs };
  if (userAgent) crawlOpts.userAgent = userAgent;
  const crawlResult = await crawl(rootUrl, crawlOpts);

  await updateReport(id, (r) => ({
    ...r,
    status: 'auditing',
    fingerprint: crawlResult.fingerprint,
    errors: [
      ...r.errors,
      ...crawlResult.errors.map((e) => ({ stage: 'crawl', message: `${e.url}: ${e.message}` })),
    ],
  }));

  const checks = await runAudit(crawlResult);
  const score = aggregateScore(checks);

  await updateReport(id, (r) => ({ ...r, status: 'reasoning', checks, score }));

  let recommendations: AuditReport['recommendations'] = [];
  let tokens: AuditReport['tokens'];
  try {
    const cfg = buildRouterConfig();
    const router = new LlmRouter(cfg);
    const orchestrator = new BmadOrchestrator(router, {
      skipWhenNoFindings: true,
      maxFindings: Number.parseInt(process.env.GEO_BMAD_MAX_FINDINGS ?? '15', 10),
      enablePromptCaching: process.env.GEO_BMAD_PROMPT_CACHING !== 'false',
    });
    const out = await orchestrator.orchestrate(crawlResult, checks);
    recommendations = out.recommendations;
    tokens = out.tokens;
  } catch (err) {
    await updateReport(id, (r) => ({
      ...r,
      errors: [...r.errors, { stage: 'bmad', message: (err as Error).message }],
    }));
  }

  const finishedAt = new Date().toISOString();
  await updateReport(id, (r) => ({
    ...r,
    status: 'completed',
    recommendations,
    ...(tokens ? { tokens } : {}),
    finishedAt,
    durationMs: new Date(finishedAt).getTime() - new Date(r.startedAt ?? finishedAt).getTime(),
  }));
}
