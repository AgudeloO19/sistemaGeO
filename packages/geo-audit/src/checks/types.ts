import type { CheckCategory, CheckResult, CrawlResult } from '@geo/shared';

export interface CheckContext {
  crawl: CrawlResult;
}

export interface GeoCheck {
  id: string;
  name: string;
  category: CheckCategory;
  weight: number;
  run: (ctx: CheckContext) => Promise<Omit<CheckResult, 'durationMs'>> | Omit<CheckResult, 'durationMs'>;
}
