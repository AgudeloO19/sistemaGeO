# sistemaGeO

Sistema de auditoría **GEO** (Generative Engine Optimization) para sitios WordPress y páginas estáticas, construido con el método **BMAD** (Breakthrough Method of Agile AI-driven Development).

GEO no es SEO. SEO busca posicionar en Google; GEO busca que tu contenido sea **citado, parafraseado o resumido por motores generativos** (ChatGPT, Claude, Perplexity, Google AI Overviews, Gemini, Copilot). El sistema audita un sitio en 12 dimensiones específicas para LLMs, genera recomendaciones priorizadas con un equipo de agentes BMAD, y deja la infraestructura lista para —en una segunda fase— aplicar los cambios automáticamente.

## Capacidades

- **Crawler dual**: detecta automáticamente si la URL es WordPress (REST API + headers) o un sitio estático, y extrae HTML, metadatos, JSON-LD, headings, enlaces, imágenes, freshness signals, autores, etc.
- **Motor de auditoría GEO** con 12 chequeos especializados (schema.org, E-E-A-T, answer-readiness, llms.txt, ai-bots, citabilidad, multimodal, entity clarity, freshness, semantic HTML, technical, content structure).
- **Equipo BMAD** de 6 agentes especializados orquestados secuencialmente con un agente Orchestrator.
- **Multi-LLM**: capa de routing entre **Anthropic Claude**, **OpenAI** y **Google Gemini**, configurable por rol BMAD.
- **Dashboard Next.js 15** (App Router) para lanzar auditorías, ver scores y consumir recomendaciones.
- **Appliers stub** (`packages/recommendations/src/appliers/*`) listos para conectar a la WP REST API o a un PR de GitHub cuando decidas escalar a auto-fix.
- **CLI** (`packages/cli`) para integrar en CI/CD.

## Estructura

```
apps/
  web/                  # Dashboard Next.js + API routes
packages/
  shared/               # Tipos, constantes, utilidades
  crawler/              # Crawler estático + cliente WP
  llm/                  # Router multi-proveedor (Claude/OpenAI/Gemini)
  geo-audit/            # Motor de checks GEO determinísticos
  bmad/                 # Agentes BMAD + orquestador
  recommendations/      # Generación, priorización y appliers
  cli/                  # CLI `geo`
docs/                   # Arquitectura, checks, workflow BMAD
```

## Requisitos

- Node.js >= 20
- pnpm >= 9
- Claves API de Anthropic, OpenAI y/o Google (al menos una)

## Inicio rápido

```bash
pnpm install
cp .env.example .env   # añade tus API keys
pnpm build
pnpm --filter @geo/web dev     # dashboard en http://localhost:3000
# o desde CLI:
pnpm --filter @geo/cli geo audit https://midominio.com
```

## Filosofía GEO

Un LLM no "ve" tu CSS. Lee texto, structured data y señales semánticas. El sistema audita exactamente lo que un crawler de LLM puede aprovechar:

| Dimensión              | Por qué importa para GEO                                                  |
|------------------------|----------------------------------------------------------------------------|
| schema.org JSON-LD     | Entidades reconocibles, contexto sin ambigüedad                            |
| Answer-readiness       | Q&A directas, frases declarativas, bullets concisos                        |
| E-E-A-T signals        | Autor, fecha, fuentes citadas: lo que el LLM usa para evaluar confianza    |
| llms.txt + robots IA   | Permitir/instruir explícitamente a GPTBot, ClaudeBot, Google-Extended      |
| Citability             | Datos verificables, fuentes externas, claims atribuibles                   |
| Semantic HTML          | h1..h6 jerárquicos, listas, tables, sections — no `<div>` soup             |
| Entity clarity         | Nombre canónico, alias, sameAs hacia Wikidata/Wikipedia                    |
| Freshness              | dateModified expuesto, no solo en el footer                                |
| Multimodal             | alt text descriptivo, captions, transcripts                                |
| Technical              | TTFB, CWV, mobile, accesibilidad (afectan re-crawl frequency)              |
| Content structure      | TL;DR al inicio, secciones cortas, FAQs                                    |
| AI bot policy          | No bloquear a los bots que quieres que te citen                            |

## Estado

Sistema funcional en **modo recomendación**. Los appliers están como stubs intencionalmente — la arquitectura ya soporta auto-fix, sólo hay que conectar `wordpress.ts` con la WP REST API y `static.ts` con tu repositorio git.

## Licencia

MIT
