# Arquitectura de sistemaGeO

```
┌─────────────────────────────────────────────────────────────┐
│                  apps/web (Next.js 15)                       │
│  ┌──────────────┐    ┌────────────────────────────────────┐  │
│  │  Dashboard   │ →  │  /api/audit  (route handler)       │  │
│  └──────────────┘    └──────────────┬─────────────────────┘  │
│                                     │                        │
│                                     ▼                        │
│              ┌────────────────────────────────────┐          │
│              │  lib/runner.ts (orquestador HTTP)  │          │
│              └──────────────┬─────────────────────┘          │
└─────────────────────────────┼────────────────────────────────┘
                              │
        ┌─────────────────────┼───────────────────────────┐
        ▼                     ▼                           ▼
 ┌──────────────┐   ┌─────────────────┐         ┌─────────────────┐
 │ @geo/crawler │ → │ @geo/geo-audit  │         │ @geo/bmad       │
 │  · static    │   │  12 checks GEO  │         │ 6 agentes +     │
 │  · WP detect │   │  · scoring      │ ──────► │ orquestador     │
 │  · WP REST   │   └─────────────────┘         └────────┬────────┘
 └──────────────┘                                        │
                                                         ▼
                                                ┌─────────────────┐
                                                │  @geo/llm       │
                                                │  router multi-  │
                                                │  proveedor      │
                                                │  Claude/OpenAI/ │
                                                │  Gemini         │
                                                └─────────────────┘
                              │
                              ▼
              ┌────────────────────────────────────┐
              │ @geo/recommendations               │
              │  · prioritizer (3 sprints)         │
              │  · WordPressApplier (stub)         │
              │  · StaticApplier (stub)            │
              └────────────────────────────────────┘
```

## Flujo de datos

1. Usuario lanza `POST /api/audit` con la URL.
2. `runner.ts` crea un `AuditReport` en `queued` y lo persiste en `audits/`.
3. Pipeline async:
   - **crawling** → `@geo/crawler.crawl()` produce `CrawlResult`.
   - **auditing** → `@geo/geo-audit.runAudit()` produce `CheckResult[]`.
   - **reasoning** → `BmadOrchestrator.orchestrate()` produce `Recommendation[]`.
   - **completed** → reporte final persistido.
4. La UI hace polling cada 3s a `/api/audit/[id]` mientras el estado siga en POLLING_STATUSES.

## Decisiones clave

- **Sin DB en MVP**: persistencia en JSON-por-reporte en disco (`GEO_AUDITS_DIR`). Migra a SQLite/Postgres cuando lo necesites; la capa `lib/store.ts` ya es una interfaz aislada.
- **Pipeline en background**: `runner.ts` lanza el pipeline con `void` para devolver inmediatamente. Si Next.js cierra el handler, considera usar un worker (BullMQ) en producción.
- **Multi-LLM con fallback**: cualquier proveedor puede fallar; el router intenta el resto.
- **Appliers como interfaz**: la arquitectura ya soporta auto-fix. Los dos appliers (`wordpress`, `static-git`) están en stub. Activarlos = quitar el `dryRun=true` forzado en `wordpress.ts` y conectar `static.ts` con tu cliente git.
