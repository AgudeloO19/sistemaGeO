// ============================================================================
// WordPressApplier — STUB en modo recomendación.
//
// Hoy SIEMPRE corre en `dryRun=true`. Devuelve el plan textual de qué llamada
// REST haría, sin ejecutarla. Cuando quieras activar el modo auto-fix:
//
//   1. Configura WORDPRESS_USERNAME / WORDPRESS_APP_PASSWORD en `.env`.
//   2. En el dashboard, marca la auditoría como "Modo auto-fix".
//   3. Quita el `opts.dryRun = true;` forzado de más abajo.
//
// El cliente subyacente (`@geo/crawler` → WordPressClient) ya implementa
// updatePost / updatePostMeta / updateMeta.
// ============================================================================

import { WordPressClient } from '@geo/crawler';
import type { Recommendation } from '@geo/shared';
import type { Applier, ApplyOptions, ApplyResult } from './types.js';

export interface WordPressApplierOptions {
  baseUrl: string; // /wp-json/
  username?: string;
  applicationPassword?: string;
}

export class WordPressApplier implements Applier {
  readonly id = 'wordpress';
  private readonly client: WordPressClient;

  constructor(private readonly opts: WordPressApplierOptions) {
    this.client = new WordPressClient({
      baseUrl: opts.baseUrl,
      auth:
        opts.username && opts.applicationPassword
          ? { username: opts.username, applicationPassword: opts.applicationPassword }
          : undefined,
    });
  }

  async apply(rec: Recommendation, opts: ApplyOptions): Promise<ApplyResult> {
    // Salvaguarda: hoy SIEMPRE dryRun.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _safeOpts = { ...opts, dryRun: true };

    const wp = rec.implementation.wordpress;
    if (!wp) {
      return {
        recommendationId: rec.id,
        applied: false,
        details: 'La recomendación no incluye instrucciones REST para WordPress.',
        errors: [],
      };
    }

    const plan = [
      `[DRY-RUN] Aplicaría a WordPress:`,
      `  - Método: ${wp.method}`,
      `  - Endpoint: ${wp.endpoint ?? '(sin endpoint específico)'}`,
      `  - Payload: ${JSON.stringify(wp.payload ?? {}, null, 2)}`,
      ``,
      `Para activar la aplicación real, ver comentario al inicio de wordpress.ts.`,
    ].join('\n');

    return {
      recommendationId: rec.id,
      applied: false,
      details: plan,
      errors: [],
    };
  }
}
