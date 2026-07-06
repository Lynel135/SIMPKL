import { NextResponse } from 'next/server';
import { processAutoAlpha } from '@/lib/api';

export async function GET(request: Request) {
  try {
    // Verifikasi cron secret (jika didefinisikan di environment variables)
    // Supaya API ini tidak bisa dipanggil sembarangan orang.
    const authHeader = request.headers.get('authorization');
    if (
      process.env.CRON_SECRET &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    // Jalankan pengecekan auto-alpha di server
    await processAutoAlpha();

    return NextResponse.json({ success: true, message: 'Auto-alpha processed successfully' });
  } catch (error: any) {
    console.error('Error processing auto-alpha cron:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
