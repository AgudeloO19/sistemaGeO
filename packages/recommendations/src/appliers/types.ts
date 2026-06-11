import type { Recommendation } from '@geo/shared';

export interface ApplyOptions {
  /** Si true, no aplica cambios reales: solo simula y devuelve el plan. */
  dryRun: boolean;
}

export interface ApplyResult {
  recommendationId: string;
  applied: boolean;
  /** Detalle del plan o respuesta del backend. */
  details: string;
  errors: string[];
}

export interface Applier {
  /** identificador del backend: "wordpress" | "static-git" | ... */
  readonly id: string;
  apply(rec: Recommendation, opts: ApplyOptions): Promise<ApplyResult>;
}
