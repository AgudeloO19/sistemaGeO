// ============================================================================
// Almacenamiento en disco de los reportes de auditoría.
//
// Ligero y serverless-friendly: cada reporte = un JSON en `${GEO_AUDITS_DIR}`.
// Suficiente para arrancar; en producción cambiarlo por SQLite o Postgres.
// ============================================================================

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { AuditReport } from '@geo/shared';

function dir(): string {
  return process.env.GEO_AUDITS_DIR ?? path.join(process.cwd(), 'audits');
}

async function ensureDir(): Promise<string> {
  const d = dir();
  await mkdir(d, { recursive: true });
  return d;
}

export async function saveReport(report: AuditReport): Promise<void> {
  const d = await ensureDir();
  const file = path.join(d, `${report.id}.json`);
  await writeFile(file, JSON.stringify(report, null, 2), 'utf8');
}

export async function getReport(id: string): Promise<AuditReport | null> {
  const d = await ensureDir();
  const file = path.join(d, `${id}.json`);
  try {
    const raw = await readFile(file, 'utf8');
    return JSON.parse(raw) as AuditReport;
  } catch {
    return null;
  }
}

export async function listReports(): Promise<AuditReport[]> {
  const d = await ensureDir();
  const files = await readdir(d).catch(() => []);
  const reports: AuditReport[] = [];
  for (const f of files) {
    if (!f.endsWith('.json')) continue;
    try {
      const raw = await readFile(path.join(d, f), 'utf8');
      reports.push(JSON.parse(raw) as AuditReport);
    } catch {
      // ignore corrupt files
    }
  }
  return reports.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function updateReport(
  id: string,
  fn: (r: AuditReport) => AuditReport,
): Promise<AuditReport | null> {
  const cur = await getReport(id);
  if (!cur) return null;
  const next = fn(cur);
  await saveReport(next);
  return next;
}
