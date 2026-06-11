import type { CheckResult, CrawlResult } from '@geo/shared';
import { ALL_CHECKS } from './checks/index.js';
import type { GeoCheck } from './checks/types.js';

export interface RunAuditOptions {
  checks?: GeoCheck[];
}

export async function runAudit(
  crawl: CrawlResult,
  opts: RunAuditOptions = {},
): Promise<CheckResult[]> {
  const checks = opts.checks ?? ALL_CHECKS;
  const results: CheckResult[] = [];
  for (const check of checks) {
    const t0 = Date.now();
    try {
      const r = await check.run({ crawl });
      results.push({ ...r, durationMs: Date.now() - t0 });
    } catch (err) {
      results.push({
        id: check.id,
        name: check.name,
        category: check.category,
        score: 0,
        weight: check.weight,
        passed: false,
        findings: [
          {
            id: `err_${check.id}`,
            severity: 'high',
            category: check.category,
            title: `Error ejecutando check ${check.id}`,
            description: (err as Error).message,
          },
        ],
        metrics: {},
        durationMs: Date.now() - t0,
      });
    }
  }
  return results;
}
