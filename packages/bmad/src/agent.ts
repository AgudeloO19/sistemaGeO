import type { LlmRouter } from '@geo/llm';
import {
  type AgentRunMetadata,
  type CheckResult,
  type CrawlResult,
  estimateCostUsd,
  type Recommendation,
  SEVERITY_RANK,
} from '@geo/shared';

export interface BmadAgentDefinition {
  id: string; // 'geo-analyst', 'content-strategist', ...
  name: string;
  title: string;
  persona: string; // sistema-prompt persistente
  focusCategories: string[];
}

export interface BmadRunContext {
  crawl: CrawlResult;
  checks: CheckResult[];
  previousAgents: { id: string; output: unknown }[];
}

export interface BmadAgentOutput {
  agentId: string;
  notes: string;
  recommendations: Recommendation[];
  metadata: AgentRunMetadata;
  rawJson?: unknown;
}

export interface BmadAgentOptions {
  /** Si true, el agente se salta cuando no hay findings en sus categorías. */
  skipWhenNoFindings?: boolean;
  /** Máximo de findings a enviar al LLM (los más severos primero). */
  maxFindings?: number;
  /** Activar prompt caching del system prompt (Anthropic). */
  enablePromptCaching?: boolean;
}

const DEFAULT_OPTIONS: Required<BmadAgentOptions> = {
  skipWhenNoFindings: true,
  maxFindings: 15,
  enablePromptCaching: true,
};

/**
 * Un agente BMAD encapsula:
 *  - una persona (system prompt curado, cacheable)
 *  - un foco (categorías de checks que le interesan)
 *  - una llamada al LLM router con role=<agent.id>
 *  - parseo de respuesta a Recommendations[]
 *
 * Optimizaciones de tokens aplicadas:
 *  1. Skip si no hay findings en sus categorías.
 *  2. Cap de findings (los más severos).
 *  3. Briefing compacto en lugar de JSON crudo del crawl.
 *  4. System prompt cacheado (Anthropic prompt caching).
 *  5. Tracking de tokens consumidos y costo estimado.
 */
export class BmadAgent {
  private readonly opts: Required<BmadAgentOptions>;

  constructor(
    private readonly def: BmadAgentDefinition,
    private readonly router: LlmRouter,
    options: BmadAgentOptions = {},
  ) {
    this.opts = { ...DEFAULT_OPTIONS, ...options };
  }

  get id(): string {
    return this.def.id;
  }

  get name(): string {
    return this.def.name;
  }

  async run(ctx: BmadRunContext): Promise<BmadAgentOutput> {
    const t0 = Date.now();
    const filtered = ctx.checks.filter((c) => this.def.focusCategories.includes(c.category));
    const allFindings = filtered.flatMap((c) => c.findings);

    // OPTIMIZACIÓN 1: skip si no hay findings que justifiquen ejecutar al agente.
    if (this.opts.skipWhenNoFindings && allFindings.length === 0) {
      const provider = this.router.resolveProvider(this.def.id);
      return {
        agentId: this.def.id,
        notes: 'Saltado: sin findings en categorías asignadas. Score saludable.',
        recommendations: [],
        metadata: {
          agentId: this.def.id,
          agentName: this.def.name,
          provider,
          model: '(skipped)',
          skipped: true,
          skipReason: 'no-findings',
          usage: { inputTokens: 0, outputTokens: 0 },
          estimatedCostUsd: 0,
          durationMs: Date.now() - t0,
        },
      };
    }

    // OPTIMIZACIÓN 2: cap a top N findings ordenados por severidad.
    const findings = [...allFindings]
      .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])
      .slice(0, this.opts.maxFindings);

    // OPTIMIZACIÓN 3: briefing compacto (no se envía crawl completo).
    const briefing = buildCompactBriefing(ctx, this.def, filtered);

    const system = `${this.def.persona}

REGLAS DE SALIDA:
- Devuelve EXCLUSIVAMENTE JSON válido siguiendo el esquema indicado.
- Cada recomendación referencia ≥1 finding por id.
- Sé concreto: incluye snippet ejecutable cuando aplique.
- Idioma: español neutro. Máximo 8 recomendaciones.`;

    const userPrompt = `Auditoría GEO:
URL: ${ctx.crawl.rootUrl}
Tipo: ${ctx.crawl.fingerprint.kind}${ctx.crawl.fingerprint.wordpress.detected ? ' (WordPress)' : ''}

Resumen de checks asignados:
${briefing}

Findings (top ${findings.length} por severidad):
${JSON.stringify(findings, null, 0)}

Genera 3-8 recomendaciones en este esquema JSON:
{
  "notes": "una frase de resumen",
  "recommendations": [{
    "title": "string corto",
    "rationale": "por qué importa para GEO",
    "expectedImpact": "qué cambia al aplicarlo",
    "severity": "critical|high|medium|low|info",
    "category": "${this.def.focusCategories[0]}",
    "effort": "low|medium|high",
    "implementation": {
      "summary": "una frase",
      "steps": ["paso 1", "paso 2"],
      "snippet": { "language": "json|html|php", "code": "..." },
      "wordpress": { "method": "REST PATCH /wp/v2/posts/{id}", "endpoint": "/wp-json/wp/v2/posts/{id}", "payload": {} }
    },
    "sourceFindings": ["id_finding"]
  }]
}`;

    // OPTIMIZACIÓN 4: prompt caching del system prompt.
    const response = await this.router.complete(
      {
        system,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.2,
        maxTokens: 2500,
        jsonSchema: { kind: 'object' },
        cacheSystem: this.opts.enablePromptCaching,
      },
      { role: this.def.id, fallback: true },
    );

    const parsed = parseOutput(response.text);
    const recs: Recommendation[] = (parsed?.recommendations ?? []).map((r) =>
      normalizeRecommendation(r, this.def),
    );

    const metadata: AgentRunMetadata = {
      agentId: this.def.id,
      agentName: this.def.name,
      provider: response.provider,
      model: response.model,
      skipped: false,
      usage: response.usage,
      estimatedCostUsd: estimateCostUsd(response.model, response.usage),
      durationMs: Date.now() - t0,
    };

    return {
      agentId: this.def.id,
      notes: parsed?.notes ?? '',
      recommendations: recs,
      metadata,
      rawJson: parsed,
    };
  }
}

interface ParsedOutput {
  notes?: string;
  recommendations?: Partial<Recommendation>[];
}

function parseOutput(text: string): ParsedOutput | null {
  const fenced = text.match(/```json\s*([\s\S]*?)```/);
  const candidate = fenced?.[1] ?? text;
  try {
    return JSON.parse(candidate) as ParsedOutput;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as ParsedOutput;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeRecommendation(
  r: Partial<Recommendation>,
  def: BmadAgentDefinition,
): Recommendation {
  return {
    id: `rec_${def.id}_${Math.random().toString(36).slice(2, 8)}`,
    severity: (r.severity ?? 'medium') as Recommendation['severity'],
    category: (r.category ?? (def.focusCategories[0] as Recommendation['category'])),
    title: r.title ?? 'Sin título',
    rationale: r.rationale ?? '',
    expectedImpact: r.expectedImpact ?? '',
    effort: (r.effort ?? 'medium') as Recommendation['effort'],
    implementation: {
      summary: r.implementation?.summary ?? '',
      steps: r.implementation?.steps ?? [],
      ...(r.implementation?.snippet ? { snippet: r.implementation.snippet } : {}),
      ...(r.implementation?.wordpress ? { wordpress: r.implementation.wordpress } : {}),
    },
    sourceFindings: r.sourceFindings ?? [],
    authoredBy: def.name,
  };
}

function buildCompactBriefing(
  ctx: BmadRunContext,
  def: BmadAgentDefinition,
  focusedChecks: CheckResult[],
): string {
  const lines: string[] = [];
  for (const c of focusedChecks) {
    lines.push(`- [${c.category}] ${c.name}: score=${c.score}/100, ${c.findings.length} findings`);
  }
  // OPTIMIZACIÓN: incluir solo notas previas relevantes, no JSON completo.
  if (ctx.previousAgents.length > 0) {
    const relevant = ctx.previousAgents
      .map((a) => {
        const notes = (a.output as { notes?: string })?.notes ?? '';
        return notes ? `- ${a.id}: ${notes.slice(0, 160)}` : '';
      })
      .filter(Boolean);
    if (relevant.length > 0) {
      lines.push('\nNotas de otros especialistas:');
      lines.push(...relevant);
    }
  }
  return lines.join('\n');
}
