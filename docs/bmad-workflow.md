# Equipo BMAD GEO

BMAD-METHOD asume un equipo de roles especializados que se pasan contexto entre sí. Para auditoría GEO usamos 6:

| Agente | Rol | Foco | LLM por defecto |
|--------|-----|------|----------------|
| **Aria** | Schema Architect | schema, entity-clarity | Anthropic |
| **Cleo** | Content Strategist | answer-readiness, content-structure | OpenAI |
| **Evan** | E-E-A-T Specialist | eeat, freshness | Gemini |
| **Cyrus** | Citability Expert | citability, multimodal | OpenAI |
| **Tess** | Technical Auditor | technical, semantic-html, ai-crawlers, llms-txt | Anthropic |
| **Geo** | GEO Analyst (Orchestrator) | todas | Anthropic |

El mapeo se controla en `.env` con `GEO_LLM_<ROLE>`.

## Flujo

```
       ┌─── Aria ───┐
       │           │
crawl  ├─── Cleo ──┤
checks ├─── Evan ──┤ ─►  Geo  ─►  Recomendaciones priorizadas
       ├─── Cyrus ─┤   (sintetiza)
       └─── Tess ──┘
```

Los cinco especialistas corren en paralelo. Geo recibe sus outputs + los checks y produce la síntesis. El orquestador deduplica por `(category, title normalizado)`, fusiona `sourceFindings`, prioriza por `severity * 10 + (4 - effort)`.

## Definiciones BMAD

Cada agente tiene una "card" en `packages/bmad/.bmad/agents/*.md` siguiendo el formato BMAD-METHOD: Role, Persona, Focus, Inputs, Outputs, Heurísticas.

El workflow completo está en `packages/bmad/.bmad/workflows/full-geo-audit.md`.

## Añadir un agente

1. Crea `packages/bmad/.bmad/agents/mi-agente.md`.
2. Añade su definición en `packages/bmad/src/agents/index.ts` (`AGENT_REGISTRY`).
3. Si es especialista (no orquestador), el `BmadOrchestrator` lo recogerá automáticamente.
4. (Opcional) Configura su LLM con `GEO_LLM_MI_AGENTE` en `.env`.
