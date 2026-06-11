import type { LlmRouter } from '@geo/llm';
import {
  type AgentRunMetadata,
  type CheckResult,
  type CrawlResult,
  type Recommendation,
  SEVERITY_RANK,
  type Severity,
  type TokenSummary,
} from '@geo/shared';
import { BmadAgent, type BmadAgentOptions, type BmadAgentOutput } from './agent.js';
import { AGENT_REGISTRY } from './agents/index.js';

export interface OrchestrationResult {
  agents: BmadAgentOutput[];
  recommendations: Recommendation[];
  finalNotes: string;
  tokens: TokenSummary;
}

export interface OrchestratorOptions extends BmadAgentOptions {}

/**
 * Workflow BMAD:
 *  1. Especialistas corren en paralelo sobre las categorías que dominan.
 *  2. El GEO Analyst sintetiza si se activó (puede saltarse si no aporta).
 *  3. Las recomendaciones se deduplican, priorizan y se devuelve un
 *     `TokenSummary` con consumo y costo estimado por agente.
 */
export class BmadOrchestrator {
  private readonly specialists: BmadAgent[];
  private readonly analyst: BmadAgent;

  constructor(
    private readonly router: LlmRouter,
    private readonly opts: OrchestratorOptions = {},
  ) {
    const defs = AGENT_REGISTRY;
    const analystDef = defs.find((d) => d.id === 'geo-analyst');
    if (!analystDef) throw new Error('GEO Analyst no encontrado en el registro');
    this.analyst = new BmadAgent(analystDef, router, opts);
    this.specialists = defs
      .filter((d) => d.id !== 'geo-analyst')
      .map((d) => new BmadAgent(d, router, opts));
  }

  async orchestrate(crawl: CrawlResult, checks: CheckResult[]): Promise<OrchestrationResult> {
    // Paso 1: especialistas en paralelo
    const settled = await Promise.allSettled(
      this.specialists.map((a) => a.run({ crawl, checks, previousAgents: [] })),
    );
    const outputs: BmadAgentOutput[] = [];
    for (let i = 0; i < settled.length; i += 1) {
      const s = settled[i]!;
      const agent = this.specialists[i]!;
      if (s.status === 'fulfilled') {
        outputs.push(s.value);
      } else {
        outputs.push({
          agentId: agent.id,
          notes: `Agente ${agent.name} falló: ${(s.reason as Error)?.message ?? 'unknown'}`,
          recommendations: [],
          metadata: {
            agentId: agent.id,
            agentName: agent.name,
            provider: this.router.resolveProvider(agent.id),
            model: '(failed)',
            skipped: true,
            skipReason: 'error',
            usage: { inputTokens: 0, outputTokens: 0 },
            estimatedCostUsd: 0,
            durationMs: 0,
          },
        });
      }
    }

    // OPTIMIZACIÓN: si los especialistas dejaron 0 recomendaciones (skip masivo
    // o todos los scores altos), no convocamos al analista.
    const specialistRecs = outputs.flatMap((o) => o.recommendations);
    let analystOutput: BmadAgentOutput;
    if (specialistRecs.length === 0) {
      analystOutput = {
        agentId: this.analyst.id,
        notes: 'Saltado: especialistas no produjeron recomendaciones, no hay nada que sintetizar.',
        recommendations: [],
        metadata: {
          agentId: this.analyst.id,
          agentName: this.analyst.name,
          provider: this.router.resolveProvider(this.analyst.id),
          model: '(skipped)',
          skipped: true,
          skipReason: 'no-input',
          usage: { inputTokens: 0, outputTokens: 0 },
          estimatedCostUsd: 0,
          durationMs: 0,
        },
      };
    } else {
      // El analyst recibe SOLO las notas y top recomendaciones, no el JSON
      // entero del crawl — un nuevo payload minimal.
      analystOutput = await this.analyst
        .run({
          crawl,
          checks,
          previousAgents: outputs.map((o) => ({ id: o.agentId, output: o })),
        })
        .catch((err) => ({
          agentId: this.analyst.id,
          notes: `GEO Analyst falló: ${(err as Error).message}`,
          recommendations: [],
          metadata: {
            agentId: this.analyst.id,
            agentName: this.analyst.name,
            provider: this.router.resolveProvider(this.analyst.id),
            model: '(error)',
            skipped: true,
            skipReason: 'error',
            usage: { inputTokens: 0, outputTokens: 0 },
            estimatedCostUsd: 0,
            durationMs: 0,
          },
        }) as BmadAgentOutput);
    }

    // Paso 3: agregación
    const all: Recommendation[] = [
      ...outputs.flatMap((o) => o.recommendations),
      ...analystOutput.recommendations,
    ];
    const ranked = prioritize(deduplicate(all));

    const tokens = summarizeTokens([...outputs, analystOutput].map((o) => o.metadata));

    return {
      agents: [...outputs, analystOutput],
      recommendations: ranked,
      finalNotes: analystOutput.notes,
      tokens,
    };
  }
}

function deduplicate(recs: Recommendation[]): Recommendation[] {
  const seen = new Map<string, Recommendation>();
  for (const r of recs) {
    const key = `${r.category}::${normalize(r.title)}`;
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, r);
    } else {
      const winner = SEVERITY_RANK[r.severity] > SEVERITY_RANK[prev.severity] ? r : prev;
      const merged: Recommendation = {
        ...winner,
        sourceFindings: [...new Set([...prev.sourceFindings, ...r.sourceFindings])],
      };
      seen.set(key, merged);
    }
  }
  return [...seen.values()];
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const EFFORT_RANK: Record<Recommendation['effort'], number> = { low: 3, medium: 2, high: 1 };

function prioritize(recs: Recommendation[]): Recommendation[] {
  return [...recs].sort((a, b) => score(b) - score(a));
}

function score(r: Recommendation): number {
  return SEVERITY_RANK[r.severity as Severity] * 10 + EFFORT_RANK[r.effort];
}

function summarizeTokens(all: AgentRunMetadata[]): TokenSummary {
  return {
    totalInputTokens: all.reduce((a, m) => a + m.usage.inputTokens, 0),
    totalOutputTokens: all.reduce((a, m) => a + m.usage.outputTokens, 0),
    totalCachedInputTokens: all.reduce((a, m) => a + (m.usage.cachedInputTokens ?? 0), 0),
    totalCacheWriteTokens: all.reduce((a, m) => a + (m.usage.cacheWriteTokens ?? 0), 0),
    estimatedCostUsd: Number(all.reduce((a, m) => a + m.estimatedCostUsd, 0).toFixed(4)),
    byAgent: all,
  };
}
