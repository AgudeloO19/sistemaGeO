import type { Recommendation } from '@geo/shared';
import { SEVERITY_RANK } from '@geo/shared';

export interface SprintPlan {
  sprint1: Recommendation[]; // críticos + quick wins
  sprint2: Recommendation[]; // alto impacto, esfuerzo medio
  backlog: Recommendation[]; // resto
}

/**
 * Reparte las recomendaciones en 3 sprints según severidad y esfuerzo.
 */
export function groupBySprints(recs: Recommendation[]): SprintPlan {
  const plan: SprintPlan = { sprint1: [], sprint2: [], backlog: [] };
  for (const r of recs) {
    const sev = SEVERITY_RANK[r.severity];
    if (sev >= 4 && r.effort === 'low') plan.sprint1.push(r); // critical/high + low effort
    else if (sev >= 4) plan.sprint2.push(r);
    else if (sev === 3 && r.effort !== 'high') plan.sprint2.push(r);
    else plan.backlog.push(r);
  }
  return plan;
}
