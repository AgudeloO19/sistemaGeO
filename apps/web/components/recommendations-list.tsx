'use client';

import type { Recommendation } from '@geo/shared';
import { useState } from 'react';

export default function RecommendationsList({ recs }: { recs: Recommendation[] }) {
  const [filter, setFilter] = useState<'all' | 'critical' | 'high'>('all');
  const filtered = recs.filter((r) => {
    if (filter === 'all') return true;
    return r.severity === filter;
  });

  if (recs.length === 0) {
    return (
      <section>
        <h2 className="mb-3 text-lg font-semibold">Recomendaciones del equipo BMAD</h2>
        <p className="text-zinc-500">
          Aún no hay recomendaciones. Si el audit está completo, revisa los errores.
        </p>
      </section>
    );
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          Recomendaciones del equipo BMAD ({recs.length})
        </h2>
        <div className="flex gap-2 text-xs">
          {(['all', 'critical', 'high'] as const).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => setFilter(k)}
              className={`rounded-full border border-white/10 px-3 py-1 ${
                filter === k ? 'bg-accent text-white' : 'text-zinc-400'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <ol className="space-y-3">
        {filtered.map((r, idx) => (
          <li key={r.id} className="geo-card">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-zinc-500">#{idx + 1}</span>
              <span className={`geo-tag sev-${r.severity}`}>{r.severity}</span>
              <span className="geo-tag bg-white/5 text-zinc-300">{r.category}</span>
              <span className="geo-tag bg-white/5 text-zinc-300">esfuerzo: {r.effort}</span>
              <span className="ml-auto text-xs text-zinc-500">por {r.authoredBy}</span>
            </div>
            <h3 className="text-base font-semibold">{r.title}</h3>
            <p className="mt-1 text-sm text-zinc-300">{r.rationale}</p>
            <p className="mt-1 text-xs text-zinc-500">
              <strong>Impacto esperado:</strong> {r.expectedImpact}
            </p>

            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-accent">
                Cómo aplicar
              </summary>
              <div className="mt-2 space-y-2 text-sm">
                <p>{r.implementation.summary}</p>
                {r.implementation.steps.length > 0 && (
                  <ol className="list-decimal space-y-1 pl-5 text-zinc-300">
                    {r.implementation.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                )}
                {r.implementation.snippet && (
                  <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/60 p-3 text-xs">
                    <code>{r.implementation.snippet.code}</code>
                  </pre>
                )}
                {r.implementation.wordpress && (
                  <div className="rounded-lg border border-white/10 bg-black/40 p-3 text-xs">
                    <p className="mb-1 font-semibold text-zinc-200">WordPress (REST):</p>
                    <p>
                      <code>{r.implementation.wordpress.method}</code>{' '}
                      {r.implementation.wordpress.endpoint && (
                        <code className="text-accent">
                          {r.implementation.wordpress.endpoint}
                        </code>
                      )}
                    </p>
                    {r.implementation.wordpress.payload != null && (
                      <pre className="mt-2 overflow-x-auto">
                        {JSON.stringify(r.implementation.wordpress.payload, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
