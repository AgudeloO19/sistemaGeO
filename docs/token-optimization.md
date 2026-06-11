# Optimización de tokens

El sistema BMAD puede consumir muchos tokens por auditoría (6 agentes × ~3-5k tokens cada uno). Estas son las **5 optimizaciones aplicadas** y cómo medirlas.

## Telemetría visible

Cada `AuditReport` incluye ahora un `tokens: TokenSummary` con:

- Tokens de input/output totales
- Tokens leídos desde cache (Anthropic prompt caching)
- Coste estimado en USD
- Desglose por agente: provider, modelo, tokens, latencia, coste

Se renderiza en el dashboard en el panel **"Consumo de tokens y costo"** (`components/token-usage-panel.tsx`).

## Las 5 optimizaciones

### 1. Anthropic prompt caching

El system prompt de cada agente (~500-1000 tokens) se repite en cada auditoría. Con `cache_control: { type: 'ephemeral' }` Anthropic lo cachea durante 5 minutos.

- Primera lectura: **+25%** (cache write)
- Lecturas posteriores: **-90%** (cache hit)

**Activar/desactivar**: `GEO_BMAD_PROMPT_CACHING=true|false` en `.env`.

### 2. Skip de agentes sin findings

Si un especialista no tiene findings en sus categorías focales (porque esos checks pasaron), no se ejecuta:

```ts
new BmadOrchestrator(router, { skipWhenNoFindings: true })
```

Ahorro típico: 1-3 agentes saltados por auditoría en sitios saludables = **~30-50% menos llamadas LLM**.

### 3. Cap de findings por agente

Sólo se envían los **top N findings ordenados por severidad** (default 15). Evita prompts gigantes cuando un check encuentra cientos de problemas similares.

```env
GEO_BMAD_MAX_FINDINGS=15
```

### 4. Briefing compacto en vez de JSON crudo

El briefing que recibe cada agente NO incluye el `CrawlResult` completo ni los `CheckResult.metrics`. Solo:
- URL y tipo de sitio
- Una línea por check con score y nº de findings
- Findings serializados sin `null:0` (whitespace mínimo)
- Notas de otros agentes truncadas a 160 chars

Reducción típica: **40-60% menos tokens de input**.

### 5. Modelos baratos por defecto

`.env.example` ahora usa los modelos más eficientes en costo:

| Rol | Modelo | $/1M in / $/1M out |
|-----|--------|-------------------|
| Anthropic | `claude-haiku-4-5` | $1 / $5 |
| OpenAI | `gpt-4o-mini` | $0.15 / $0.60 |
| Gemini | `gemini-1.5-flash-latest` | $0.075 / $0.30 |

**Antes** (Opus + GPT-4o + Gemini Pro): ~$0.40-0.80 por auditoría.
**Ahora** (Haiku + 4o-mini + Flash, con caching y skip): ~$0.01-0.03 por auditoría — **reducción >95%**.

## Cuándo subir de modelo

- **Calidad de recomendaciones baja** → sube Geo (analyst) a Sonnet o Opus.
- **Snippets de JSON-LD inválidos** → sube Aria (Schema Architect) a Sonnet.
- **Texto plano genérico** → sube Cleo (Content Strategist) a GPT-4o.

Cambia sólo lo necesario en `.env`:
```env
GEO_LLM_GEO_ANALYST=anthropic
ANTHROPIC_MODEL=claude-sonnet-4-6     # sube TODOS los Anthropic
```

Si quieres modelo por rol distinto, el código admite extensión: actualmente todos los Anthropic comparten `ANTHROPIC_MODEL`. Para split por rol, añade `GEO_LLM_GEO_ANALYST_MODEL=claude-opus-4-7` y léelo en `buildRouterConfig()` (apps/web/lib/runner.ts).

## Próximas optimizaciones (no aplicadas todavía)

- **Cache local por URL hash + checks hash**: si re-audi tas el mismo sitio en <X horas y los checks dan el mismo output, devuelve recomendaciones cacheadas (0 tokens).
- **Streaming de tokens**: mostrar progreso de generación en tiempo real.
- **Batch llamadas Anthropic**: API Batch ofrece 50% de descuento si tolera latencia >24h (no aplicable para UI interactiva).
- **OpenAI structured outputs nativos**: ahora usamos `response_format: json_object`, pero `json_schema` con strict mode evita re-tries por JSON malformado.
