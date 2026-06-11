import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'sistemaGeO — Auditor GEO con BMAD',
  description:
    'Auditoría de Generative Engine Optimization para WordPress y sitios estáticos, con un equipo de agentes BMAD.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header className="border-b border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
              <span className="text-accent">sistemaGeO</span>
              <span className="rounded bg-white/10 px-2 py-0.5 text-xs uppercase tracking-wider">
                BMAD
              </span>
            </Link>
            <nav className="flex gap-5 text-sm text-zinc-400">
              <Link href="/" className="hover:text-zinc-100">
                Nueva auditoría
              </Link>
              <Link href="/audits" className="hover:text-zinc-100">
                Historial
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
        <footer className="mx-auto max-w-6xl px-6 py-10 text-xs text-zinc-500">
          sistemaGeO · MIT · auditor GEO con un equipo BMAD de 6 agentes
        </footer>
      </body>
    </html>
  );
}
