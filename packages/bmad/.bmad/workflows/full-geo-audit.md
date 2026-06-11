# Workflow: Full GEO Audit

## Trigger
- CLI: `geo audit <url>`
- Dashboard: formulario de "Nueva auditoría"
- API: `POST /api/audit`

## Etapas

### 1. Crawl
- Fetch del root + robots.txt + llms.txt + sitemap
- Detección WordPress (REST API, version, theme)
- Hasta `GEO_CRAWLER_MAX_PAGES` páginas adicionales del sitemap (paralelo)

### 2. Checks determinísticos
Los 12 checks GEO corren sobre `CrawlResult` y producen `CheckResult[]` con score, findings y métricas.

### 3. Especialistas BMAD (paralelo)
Cinco agentes corren en paralelo sobre las categorías que dominan:
- **Aria** — Schema Architect
- **Cleo** — Content Strategist
- **Evan** — E-E-A-T Specialist
- **Cyrus** — Citability Expert
- **Tess** — Technical Auditor

Cada uno recibe sólo los findings de sus categorías y produce 3-8 recomendaciones con snippets concretos.

### 4. Síntesis (GEO Analyst)
**Geo** consume las recomendaciones de todos los especialistas y produce:
- Notas de síntesis
- Recomendaciones agregadas/fusionadas
- Detección de conflictos

### 5. Priorización
El orquestador deduplica por (categoría, título normalizado), fusiona findings y ordena por:
`score = severity_rank * 10 + (4 - effort_rank)`

### 6. Persistencia
El reporte se guarda en `${GEO_AUDITS_DIR}/<audit-id>.json` y queda disponible en el dashboard.

### 7. (Opcional) Apply
Cuando esté habilitado el modo auto-fix, cada recomendación con `implementation.wordpress` se envía al `WordPressApplier`. Hoy es stub — ver `recommendations/src/appliers/wordpress.ts`.
