# Los 12 chequeos GEO

Cada chequeo emite `score` (0..100), `weight` y `findings[]`. El score global pondera por `weight`.

| ID | Nombre | Categoría | Peso | Qué mide |
|----|--------|-----------|------|----------|
| `schema-org` | Datos estructurados schema.org | schema | 14 | Cobertura JSON-LD, tipos relevantes (Article, Organization, FAQPage, BreadcrumbList) |
| `answer-readiness` | Listo para responder | answer-readiness | 13 | TL;DR, headings-pregunta, frases <22 palabras, listas/tablas |
| `eeat-signals` | Señales E-E-A-T | eeat | 12 | Autor, fechas, About/Contact/Privacy |
| `content-structure` | Estructura del contenido | content-structure | 10 | H1 único, jerarquía H2/H3, longitud, meta description |
| `semantic-html` | HTML semántico | semantic-html | 8 | Landmarks (main, article, section, …), ratio semántico/div |
| `citability` | Citabilidad y fuentes | citability | 9 | Enlaces .gov/.edu/Wikidata, blockquotes, números, datos |
| `entity-clarity` | Claridad de entidad | entity-clarity | 8 | Organization con sameAs (Wikidata, LinkedIn, …) |
| `llms-txt` | Archivo llms.txt | llms-txt | 6 | Existencia y calidad de `/llms.txt` |
| `ai-crawlers` | Política para crawlers IA | ai-crawlers | 7 | robots.txt, GPTBot/ClaudeBot/PerplexityBot, sitemaps |
| `freshness` | Frescura | freshness | 6 | dateModified visible, recencia |
| `multimodal` | Accesibilidad multimodal | multimodal | 4 | alt text descriptivo, figure/figcaption |
| `technical` | Salud técnica | technical | 3 | HTTPS, canonical, TTFB, OG/Twitter, tamaño HTML |

## Cómo añadir un nuevo check

1. Crea `packages/geo-audit/src/checks/mi-check.ts` exportando un `GeoCheck`.
2. Decide categoría (puede ser nueva: actualiza `CheckCategory` y `CATEGORY_WEIGHTS`).
3. Registra en `packages/geo-audit/src/checks/index.ts`.
4. Si el check tiene findings que requieren un agente especializado, añade ese rol en `AGENT_REGISTRY`.
