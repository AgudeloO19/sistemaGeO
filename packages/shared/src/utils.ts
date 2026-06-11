import { GRADE_THRESHOLDS } from './constants.js';
import type { AuditScore, CategoryScore, CheckResult } from './types.js';

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

export function gradeFromScore(score: number): AuditScore['grade'] {
  for (const { grade, min } of GRADE_THRESHOLDS) {
    if (score >= min) return grade;
  }
  return 'F';
}

export function aggregateScore(checks: CheckResult[]): AuditScore {
  const byCat = new Map<CategoryScore['category'], { score: number; weight: number; n: number }>();
  for (const c of checks) {
    const cur = byCat.get(c.category) ?? { score: 0, weight: c.weight, n: 0 };
    cur.score += c.score;
    cur.n += 1;
    byCat.set(c.category, cur);
  }

  const categories: CategoryScore[] = [];
  let totalWeighted = 0;
  let totalWeight = 0;

  for (const [category, agg] of byCat) {
    const avg = agg.n === 0 ? 0 : agg.score / agg.n;
    categories.push({ category, score: Math.round(avg), weight: agg.weight });
    totalWeighted += avg * agg.weight;
    totalWeight += agg.weight;
  }

  const overall = totalWeight === 0 ? 0 : Math.round(totalWeighted / totalWeight);
  return { overall, grade: gradeFromScore(overall), categories };
}

export function uid(prefix = 'a'): string {
  const ts = Date.now().toString(36);
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${ts}${rnd}`;
}

export function safeUrl(input: string): URL | null {
  try {
    return new URL(input);
  } catch {
    return null;
  }
}

export function uniqueBy<T, K>(arr: T[], key: (item: T) => K): T[] {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const item of arr) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

export function truncate(text: string, max = 280): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

import { TOKEN_PRICING, type TokenUsage } from './types.js';

export function estimateCostUsd(model: string, usage: TokenUsage): number {
  const p = TOKEN_PRICING[model];
  if (!p) return 0;
  const inputCost = (usage.inputTokens / 1_000_000) * p.input;
  const outputCost = (usage.outputTokens / 1_000_000) * p.output;
  const cachedCost = ((usage.cachedInputTokens ?? 0) / 1_000_000) * (p.cached ?? p.input);
  const writeCost = ((usage.cacheWriteTokens ?? 0) / 1_000_000) * (p.input * 1.25);
  return Number((inputCost + outputCost + cachedCost + writeCost).toFixed(4));
}
