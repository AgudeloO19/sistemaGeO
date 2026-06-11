// ============================================================================
// StaticApplier — STUB.
//
// Cuando escales a auto-fix de sitios estáticos:
//  1. Conecta este applier con tu repo git (GitHub MCP, simple-git, etc.).
//  2. Crea un branch por auditoría, aplica snippets a los archivos relevantes
//     y abre un PR con la descripción autocompletada.
// ============================================================================

import type { Recommendation } from '@geo/shared';
import type { Applier, ApplyOptions, ApplyResult } from './types.js';

export interface StaticApplierOptions {
  /** Carpeta local del repo o URL del repo. */
  workdir: string;
}

export class StaticApplier implements Applier {
  readonly id = 'static-git';
  constructor(private readonly opts: StaticApplierOptions) {}

  async apply(rec: Recommendation, _opts: ApplyOptions): Promise<ApplyResult> {
    const snippet = rec.implementation.snippet;
    const details = snippet
      ? [
          `[DRY-RUN] Modificación sugerida para sitio estático (${this.opts.workdir}):`,
          `Lenguaje: ${snippet.language}`,
          `Snippet:`,
          snippet.code,
          ``,
          `Pasos sugeridos:`,
          ...rec.implementation.steps.map((s, i) => `  ${i + 1}. ${s}`),
          ``,
          `Para activar auto-PR, conecta este applier con tu cliente git.`,
        ].join('\n')
      : 'La recomendación no incluye snippet para aplicar.';

    return {
      recommendationId: rec.id,
      applied: false,
      details,
      errors: [],
    };
  }
}
