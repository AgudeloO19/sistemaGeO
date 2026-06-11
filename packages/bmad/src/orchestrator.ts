import type { LlmRouter } from '@geo/llm';
import type { CheckResult, CrawlResult, Recommendation, Severity } from '@geo/shared';
import { SEVERITY_RANK } from '@geo/shared';
import { BmadAgent, type BmadAgentOutput } from './agent.js';
import { AGENT_REGISTRY } from './agents/index.js';

export interface OrchestrationResult {
  agents: BmadAgentOutput[];
  recommendations: Recommendation[];
  finalNotes: string;
}

/**
 * Workflow BMAD:
 *  1. Especialistas corren en paralelo sobre las categorías que dominan.
 *  2. El GEO Analyst consume sus outputs y produce un resumen + plan priorizado.
 *  3. Las recomendaciones se deduplican, se priorizan por severidad×impacto/esfuerzo
 *     y se devuelven al cliente.
 */
export class BmadOrchestrator {
  private readonly specialists: BmadAgent[];
  private readonly analyst: BmadAgent;

  constructor(private readonly router: LlmRouter) {
    const defs = AGENT_REGISTRY;
    const analystDef = defs.find((d) => d.id === 'geo-analyst');
    if (!analystDef) throw new Error('GEO Analyst no encontrado en el registro');
    this.analyst = new BmadAgent(analystDef, router);
    this.specialists = defs
      .filter((d) => d.id !== 'geo-analyst')
      .map((d) => new BmadAgent(d, router));
  }

  async orchestrate(crawl: CrawlResult, checks: CheckResult[]): Promise<OrchestrationResult> {
    // Paso 1: especialistas en paralelo
    const settled = await Promise.allSettled(
      this.specialists.map((a) =>
        a.run({ crawl, checks, previousAgents: [] }),
      ),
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
        });
      }
    }

    // Paso 2: el analista sintetiza
    const analystOutput = await this.analyst
      .run({
        crawl,
        checks,
        previousAgents: outputs.map((o) => ({ id: o.agentId, output: o })),
      })
      .catch((err) => ({
        agentId: this.analyst.id,
        notes: `GEO Analyst falló: ${(err as Error).message}`,
        recommendations: [],
      } as BmadAgentOutput));

    // Paso 3: agregación
    const all: Recommendation[] = [
      ...outputs.flatMap((o) => o.recommendations),
      ...analystOutput.recommendations,
    ];
    const ranked = prioritize(deduplicate(all));

    return {
      agents: [...outputs, analystOutput],
      recommendations: ranked,
      finalNotes: analystOutput.notes,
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
      // Conservar el de mayor severidad y fusionar findings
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
  return [...recs].sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    return sb - sa;
  });
}

function score(r: Recommendation): number {
  return SEVERITY_RANK[r.severity as Severity] * 10 + EFFORT_RANK[r.effort];
}
