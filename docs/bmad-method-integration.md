# BMAD-METHOD oficial + agentes de runtime

En el repo conviven **dos usos distintos** del método BMAD. Es importante no confundirlos:

## 1. BMAD-METHOD oficial — para desarrollar el proyecto

Instalado en `_bmad/` (módulo BMM v6.8.0) y como **44 skills** de Claude Code en `.claude/skills/`.

Sirve para que **tú** evoluciones sistemaGeO: planificar features, diseñar arquitectura, escribir historias de usuario, hacer reviews. Lo usas desde Claude Code invocando skills.

**Agentes de planificación disponibles:**

| Skill | Para qué |
|-------|----------|
| `bmad-agent-analyst` | Brainstorming, investigación, descubrimiento |
| `bmad-agent-pm` | Crear PRDs, gestionar product backlog |
| `bmad-agent-architect` | Diseñar arquitectura técnica |
| `bmad-agent-dev` | Implementar historias |
| `bmad-agent-ux-designer` | Decisiones de UX |
| `bmad-agent-tech-writer` | Documentación |

**Workflows típicos:**

| Skill | Para qué |
|-------|----------|
| `bmad-product-brief` | Brief inicial de producto |
| `bmad-create-prd` | Construir el PRD |
| `bmad-create-architecture` | Architecture doc |
| `bmad-create-epics-and-stories` | Romper PRD en epics + stories |
| `bmad-create-story` | Una historia individual |
| `bmad-dev-story` | Implementar una historia |
| `bmad-code-review` | Review de PR |
| `bmad-retrospective` | Retrospectiva de sprint |

**Cómo usarlos:** dentro de Claude Code escribe el nombre del skill o pídeme "actúa como el agente Architect de BMAD y diseña X".

**Artefactos generados:** quedan en `_bmad-output/planning-artifacts/` e `_bmad-output/implementation-artifacts/`.

---

## 2. Agentes BMAD-style en runtime — dentro del producto

Implementados en `packages/bmad/`. Son **6 agentes especializados en GEO** (Aria, Cleo, Evan, Cyrus, Tess, Geo) que corren **cada vez que un usuario lanza una auditoría**. No son skills de Claude Code: son código TypeScript que llama a Claude/OpenAI/Gemini directamente.

Estos agentes:
- viven en `packages/bmad/src/agents/`
- sus personas en `packages/bmad/.bmad/agents/*.md` (siguen el formato BMAD pero NO son ejecutables por Claude Code)
- el orquestador en `packages/bmad/src/orchestrator.ts`

---

## ¿Cuándo uso cuál?

| Acción | Sistema |
|--------|---------|
| Planear nueva feature de sistemaGeO | BMAD oficial (skill `bmad-agent-pm`) |
| Diseñar el módulo de auto-fix | BMAD oficial (skill `bmad-agent-architect`) |
| Escribir la historia "aplicar JSON-LD en WP" | BMAD oficial (skill `bmad-create-story`) |
| Implementar esa historia | BMAD oficial (skill `bmad-dev-story`) |
| Auditar `https://cliente.com` | Producto sistemaGeO (los 6 agentes runtime) |
| Generar recomendaciones para un cliente | Producto sistemaGeO |
