import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { companionVsix } from '@/lib/natural-package';

export const runtime = 'nodejs';

export async function GET() {
  if (!(await cookies()).get('study_sid')?.value) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  try {
    return new NextResponse(new Uint8Array(companionVsix()), { headers: { 'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="study-companion.vsix"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 503 });
  }
}
