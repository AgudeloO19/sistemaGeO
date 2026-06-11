import type { TokenSummary } from '@geo/shared';

export default function TokenUsagePanel({ tokens }: { tokens: TokenSummary | undefined }) {
  if (!tokens || tokens.byAgent.length === 0) {
    return (
      <section>
        <h2 className="mb-3 text-lg font-semibold">Consumo de tokens</h2>
        <p className="text-zinc-500">Aún no hay telemetría — la fase BMAD no se ha ejecutado.</p>
      </section>
    );
  }

  const cacheSavings =
    tokens.totalCachedInputTokens > 0
      ? Math.round((tokens.totalCachedInputTokens / (tokens.totalCachedInputTokens + tokens.totalInputTokens)) * 100)
      : 0;

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">Consumo de tokens y costo</h2>

      <div className="geo-card mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Input" value={fmt(tokens.totalInputTokens)} sub="tokens" />
        <Metric label="Output" value={fmt(tokens.totalOutputTokens)} sub="tokens" />
        <Metric
          label="Cache hit"
          value={fmt(tokens.totalCachedInputTokens)}
          sub={`${cacheSavings}% del input cacheado`}
          highlight={cacheSavings > 20}
        />
        <Metric
          label="Coste estimado"
          value={`$${tokens.estimatedCostUsd.toFixed(4)}`}
          sub="USD"
          highlight
        />
      </div>

      <h3 className="mb-2 text-sm font-semibold text-zinc-400">Por agente</h3>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-white/10 text-left text-xs text-zinc-500">
            <th className="py-2">Agente</th>
            <th className="py-2">Modelo</th>
            <th className="py-2 text-right">Input</th>
            <th className="py-2 text-right">Output</th>
            <th className="py-2 text-right">Cache hit</th>
            <th className="py-2 text-right">Coste</th>
            <th className="py-2 text-right">Latencia</th>
          </tr>
        </thead>
        <tbody>
          {tokens.byAgent.map((a) => (
            <tr key={a.agentId} className="border-b border-white/5">
              <td className="py-2">
                <span className="font-medium">{a.agentName}</span>
                {a.skipped && (
                  <span className="ml-2 rounded bg-zinc-500/15 px-1.5 py-0.5 text-[10px] text-zinc-300">
                    skipped: {a.skipReason}
                  </span>
                )}
              </td>
              <td className="py-2 font-mono text-xs text-zinc-400">
                {a.provider}/{a.model}
              </td>
              <td className="py-2 text-right font-mono">{fmt(a.usage.inputTokens)}</td>
              <td className="py-2 text-right font-mono">{fmt(a.usage.outputTokens)}</td>
              <td className="py-2 text-right font-mono text-emerald-300">
                {fmt(a.usage.cachedInputTokens ?? 0)}
              </td>
              <td className="py-2 text-right font-mono">${a.estimatedCostUsd.toFixed(4)}</td>
              <td className="py-2 text-right font-mono text-zinc-500">{a.durationMs}ms</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 text-xs text-zinc-500">
        Precios estimados a partir de tarifas públicas. Cache hit = tokens leídos desde el system
        prompt cacheado (cuestan ~10% del input normal).
      </p>
    </section>
  );
}

function Metric({
  label,
  value,
  sub,
  highlight = false,
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${highlight ? 'text-accent' : ''}`}>{value}</p>
      <p className="text-xs text-zinc-500">{sub}</p>
    </div>
  );
}

function fmt(n: number): string {
  return n.toLocaleString();
}
