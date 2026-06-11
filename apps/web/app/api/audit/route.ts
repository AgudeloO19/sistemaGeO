import { NextResponse } from 'next/server';
import { launchAudit } from '@/lib/runner';
import { listReports } from '@/lib/store';

export const runtime = 'nodejs';

export async function GET() {
  const reports = await listReports();
  return NextResponse.json({ reports });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { url?: string };
  if (!body.url || !/^https?:\/\//i.test(body.url)) {
    return NextResponse.json({ error: 'URL inválida' }, { status: 400 });
  }
  try {
    const report = await launchAudit(body.url);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
