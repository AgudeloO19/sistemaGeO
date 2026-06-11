import type { LlmRouter } from '@geo/llm';
import type { CheckResult, CrawlResult, Recommendation } from '@geo/shared';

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
  rawJson?: unknown;
}

/**
 * Un agente BMAD encapsula:
 *  - una persona (system prompt curado)
 *  - un foco (categorías de checks que le interesan)
 *  - una llamada al LLM router con role=<agent.id>
 *  - parseo de respuesta a Recommendations[]
 */
export class BmadAgent {
  constructor(
    private readonly def: BmadAgentDefinition,
    private readonly router: LlmRouter,
  ) {}

  get id(): string {
    return this.def.id;
  }

  get name(): string {
    return this.def.name;
  }

  async run(ctx: BmadRunContext): Promise<BmadAgentOutput> {
    const filtered = ctx.checks.filter((c) => this.def.focusCategories.includes(c.category));
    const focusedFindings = filtered.flatMap((c) => c.findings);
    const briefing = buildBriefing(ctx, this.def, filtered);

    const system = `${this.def.persona}

IMPORTANTE:
- Responde EXCLUSIVAMENTE con JSON válido siguiendo el esquema indicado.
- No inventes hallazgos: cada recomendación debe referenciar al menos un finding por id.
- Sé concreto: incluye snippet de código JSON-LD, HTML o WP REST cuando aplique.
- Idioma: español neutro.`;

    const userPrompt = `Auditoría GEO recibida.

URL raíz: ${ctx.crawl.rootUrl}
Tipo de sitio: ${ctx.crawl.fingerprint.kind} (WordPress: ${ctx.crawl.fingerprint.wordpress.detected})

Briefing para ${this.def.title}:
${briefing}

Findings asignados a ti (categorías: ${this.def.focusCategories.join(', ')}):
${JSON.stringify(focusedFindings.slice(0, 40), null, 2)}

Genera de 3 a 8 recomendaciones priorizadas con el siguiente esquema JSON:
{
  "notes": "resumen breve para el orquestador",
  "recommendations": [
    {
      "title": "string",
      "rationale": "por qué importa para GEO",
      "expectedImpact": "qué pasa al aplicarlo",
      "severity": "critical|high|medium|low|info",
      "category": "${this.def.focusCategories[0]}",
      "effort": "low|medium|high",
      "implementation": {
        "summary": "resumen en una frase",
        "steps": ["paso 1", "paso 2"],
        "snippet": { "language": "json|html|php", "code": "..." },
        "wordpress": { "method": "REST PATCH /wp/v2/posts/{id}", "endpoint": "/wp-json/wp/v2/posts/{id}", "payload": {} }
      },
      "sourceFindings": ["id_de_finding"]
    }
  ]
}`;

    const response = await this.router.complete(
      {
        system,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.2,
        maxTokens: 4096,
        jsonSchema: { kind: 'object' },
      },
      { role: this.def.id, fallback: true },
    );

    const parsed = parseOutput(response.text);
    const recs: Recommendation[] = (parsed?.recommendations ?? []).map((r) =>
      normalizeRecommendation(r, this.def),
    );
    return {
      agentId: this.def.id,
      notes: parsed?.notes ?? '',
      recommendations: recs,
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
    // intentar recortar al primer { y último }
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

function buildBriefing(
  ctx: BmadRunContext,
  def: BmadAgentDefinition,
  focusedChecks: CheckResult[],
): string {
  const lines: string[] = [];
  for (const c of focusedChecks) {
    lines.push(
      `- [${c.category}] ${c.name} → score ${c.score}/100 (peso ${c.weight}), findings: ${c.findings.length}`,
    );
    for (const [k, v] of Object.entries(c.metrics).slice(0, 4)) {
      lines.push(`    · ${k}: ${v}`);
    }
  }
  if (ctx.previousAgents.length > 0) {
    lines.push('\nNotas de agentes previos:');
    for (const a of ctx.previousAgents) {
      const notes = (a.output as { notes?: string })?.notes ?? '';
      if (notes) lines.push(`- ${a.id}: ${notes.slice(0, 240)}`);
    }
  }
  return lines.join('\n');
}
