import type { AuditReport } from '@geo/shared';

const GRADE_COLORS: Record<string, string> = {
  A: 'text-emerald-300',
  B: 'text-lime-300',
  C: 'text-amber-300',
  D: 'text-orange-300',
  F: 'text-red-300',
};

export default function ScoreCard({ report }: { report: AuditReport }) {
  return (
    <section className="geo-card">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-500">Score GEO global</p>
          <p className="text-6xl font-bold">{report.score.overall}</p>
          <p className={`text-2xl font-bold ${GRADE_COLORS[report.score.grade] ?? 'text-zinc-300'}`}>
            Grade {report.score.grade}
          </p>
        </div>
        <div className="grid flex-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {report.score.categories.map((c) => (
            <div key={c.category} className="rounded-lg border border-white/5 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">{c.category}</p>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-lg font-mono">{c.score}</span>
                <span className="text-xs text-zinc-500">peso {c.weight}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-white/5">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${Math.min(100, c.score)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
