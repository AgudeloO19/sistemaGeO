import AuditForm from '@/components/audit-form';
import { listReports } from '@/lib/store';
import Link from 'next/link';

export default async function HomePage() {
  const reports = (await listReports()).slice(0, 6);

  return (
    <div className="space-y-12">
      <section className="space-y-4">
        <h1 className="text-4xl font-bold leading-tight">
          Auditoría <span className="text-accent">GEO</span> para WordPress y sitios estáticos
        </h1>
        <p className="max-w-2xl text-zinc-400">
          El sistema crawlea tu sitio, ejecuta 12 chequeos especializados en Generative Engine
          Optimization y un equipo de 6 agentes BMAD genera recomendaciones priorizadas con snippets
          listos para aplicar.
        </p>
        <AuditForm />
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Auditorías recientes</h2>
        {reports.length === 0 ? (
          <p className="text-zinc-500">Aún no hay auditorías. Lanza la primera arriba.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {reports.map((r) => (
              <li key={r.id} className="geo-card">
                <Link href={`/audits/${r.id}`} className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-zinc-100">{r.rootUrl}</p>
                    <p className="text-xs text-zinc-500">
                      {new Date(r.createdAt).toLocaleString()} · {r.status}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold">{r.score.overall}</p>
                    <p className="text-xs uppercase tracking-wide text-zinc-400">
                      Grade {r.score.grade}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="geo-card">
          <h3 className="font-semibold">12 chequeos GEO</h3>
          <p className="mt-2 text-sm text-zinc-400">
            schema.org, answer-readiness, E-E-A-T, citabilidad, llms.txt, AI crawlers, freshness,
            multimodal, semantic HTML, entity clarity, content structure, technical.
          </p>
        </div>
        <div className="geo-card">
          <h3 className="font-semibold">6 agentes BMAD</h3>
          <p className="mt-2 text-sm text-zinc-400">
            Aria, Cleo, Evan, Cyrus, Tess y Geo trabajan en paralelo y un orquestador sintetiza el
            plan.
          </p>
        </div>
        <div className="geo-card">
          <h3 className="font-semibold">Multi-LLM</h3>
          <p className="mt-2 text-sm text-zinc-400">
            Cada agente puede correr en Claude, OpenAI o Gemini. Configurable por rol y con fallback
            automático.
          </p>
        </div>
      </section>
    </div>
  );
}
