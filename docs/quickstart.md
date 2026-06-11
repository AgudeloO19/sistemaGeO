# Quickstart

## 1. Prerrequisitos

- Node.js >= 20
- pnpm >= 9 (`corepack enable && corepack prepare pnpm@latest --activate`)
- Al menos una API key: Anthropic, OpenAI o Google.

## 2. Setup

```bash
git clone <repo> && cd sistemaGeO
pnpm install
cp .env.example .env
$EDITOR .env   # añade tus API keys
pnpm build
```

## 3. Dashboard

```bash
pnpm dev   # equivalente a pnpm --filter @geo/web dev
```

Abre `http://localhost:3000`, pega una URL, lanza la auditoría. La página de detalle hace polling cada 3 segundos hasta que el pipeline termina.

## 4. CLI

```bash
pnpm --filter @geo/cli build
node packages/cli/dist/index.js audit https://midominio.com --out=audit.json
```

## 5. WordPress

Para que el crawler detecte tu sitio como WP y use la REST API:

- El detector funciona sin auth (lee el header `link rel="api.w.org"` y heurísticas en HTML).
- Para inspeccionar borradores o preparar el modo auto-fix, genera una **Application Password**:
  1. wp-admin → Users → tu usuario → Application Passwords
  2. Pon `WORDPRESS_USERNAME` y `WORDPRESS_APP_PASSWORD` en `.env`

## 6. Escalar a auto-fix

Cuando quieras pasar de "solo recomendaciones" a "el sistema aplica los cambios":

1. **WordPress**: en `packages/recommendations/src/appliers/wordpress.ts`, elimina el bloque que fuerza `dryRun=true`. El `WordPressClient` ya implementa `updatePost` y `updatePostMeta`.
2. **Sitios estáticos**: conecta `packages/recommendations/src/appliers/static.ts` con tu cliente git (simple-git o el MCP de GitHub) para abrir PRs.
3. Añade una bandera `applyMode` al `AuditReport` y un botón "Aplicar" en cada recomendación del dashboard.
