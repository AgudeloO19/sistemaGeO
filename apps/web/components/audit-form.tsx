'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function AuditForm() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const j = (await r.json()) as { report?: { id: string }; error?: string };
      if (!r.ok || !j.report) {
        setErr(j.error ?? 'Error');
        return;
      }
      router.push(`/audits/${j.report.id}`);
    } catch (error) {
      setErr((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap gap-3">
      <input
        type="url"
        required
        placeholder="https://midominio.com"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className="min-w-[320px] flex-1 rounded-lg border border-white/10 bg-black/40 px-4 py-3 text-zinc-100 outline-none focus:border-accent"
      />
      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-accent px-6 py-3 font-medium text-white disabled:opacity-50"
      >
        {loading ? 'Lanzando…' : 'Auditar'}
      </button>
      {err && <p className="w-full text-sm text-red-400">{err}</p>}
    </form>
  );
}
