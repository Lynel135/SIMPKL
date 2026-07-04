import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import MAINTENANCE_MODE from '@/config/maintenance';


export function middleware(request: NextRequest) {
    // Kalau maintenance mode aktif dan bukan halaman maintenance
    if (MAINTENANCE_MODE && !request.nextUrl.pathname.startsWith('/maintenance')) {
        // Izinkan akses ke file statis
        if (
            request.nextUrl.pathname.startsWith('/_next') ||
            request.nextUrl.pathname.startsWith('/static') ||
            request.nextUrl.pathname.includes('.')
        ) {
            return NextResponse.next();
        }

        return NextResponse.redirect(new URL('/maintenance', request.url));
    }

    return NextResponse.next();
}