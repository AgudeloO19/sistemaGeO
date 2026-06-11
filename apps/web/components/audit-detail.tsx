'use client';

import type { AuditReport } from '@geo/shared';
import { useEffect, useState } from 'react';
import RecommendationsList from './recommendations-list';
import ScoreCard from './score-card';
import TokenUsagePanel from './token-usage-panel';

const POLLING_STATUSES = new Set(['queued', 'crawling', 'auditing', 'reasoning']);

export default function AuditDetail({ initial }: { initial: AuditReport }) {
  const [report, setReport] = useState<AuditReport>(initial);

  useEffect(() => {
    if (!POLLING_STATUSES.has(report.status)) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/audit/${report.id}`).then((x) => x.json() as Promise<{ report: AuditReport }>);
      setReport(r.report);
      if (!POLLING_STATUSES.has(r.report.status)) clearInterval(t);
    }, 3000);
    return () => clearInterval(t);
  }, [report.id, report.status]);

  const running = POLLING_STATUSES.has(report.status);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{report.rootUrl}</h1>
          <p className="text-sm text-zinc-500">
            ID: <span className="font-mono">{report.id}</span> · estado:{' '}
            <span className="text-zinc-300">{report.status}</span>
          </p>
        </div>
        {running && (
          <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs text-amber-200">
            En progreso… auto-actualización cada 3s
          </span>
        )}
      </header>

      <ScoreCard report={report} />

      <section>
        <h2 className="mb-3 text-lg font-semibold">Fingerprint del sitio</h2>
        <div className="geo-card grid gap-3 text-sm md:grid-cols-2">
          <Row label="Tipo" value={report.fingerprint.kind} />
          <Row label="WordPress" value={report.fingerprint.wordpress.detected ? 'sí' : 'no'} />
          <Row label="Versión WP" value={report.fingerprint.wordpress.version} />
          <Row label="Theme" value={report.fingerprint.wordpress.theme} />
          <Row label="Framework" value={report.fingerprint.framework} />
          <Row label="CDN" value={report.fingerprint.cdn} />
          <Row label="Server" value={report.fingerprint.server} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Chequeos GEO ({report.checks.length})</h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {report.checks.map((c) => (
            <div key={c.id} className="geo-card">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-medium">{c.name}</h3>
                <span className="font-mono text-lg">{c.score}</span>
              </div>
              <p className="mb-2 text-xs text-zinc-500">
                Categoría: {c.category} · peso {c.weight}
              </p>
              <p className="text-xs text-zinc-400">
                {c.findings.length} hallazgo(s) ·{' '}
                {c.passed ? (
                  <span className="text-emerald-300">OK</span>
                ) : (
                  <span className="text-orange-300">requiere mejora</span>
                )}
              </p>
            </div>
          ))}
        </div>
      </section>

      <RecommendationsList recs={report.recommendations} />

      <TokenUsagePanel tokens={report.tokens} />

      {report.errors.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-red-300">Errores</h2>
          <ul className="space-y-1 text-sm text-red-300">
            {report.errors.map((e, i) => (
              <li key={i}>
                [{e.stage}] {e.message}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-1.5">
      <span className="text-zinc-500">{label}</span>
      <span className="text-zinc-100">{value ?? '—'}</span>
    </div>
  );
}
