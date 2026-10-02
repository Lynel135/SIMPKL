'use client';

import { useAuth } from '@/hooks/useAuth';
import { getStudentAttendanceHistory, getAttendancePhotos } from '@/lib/api';
import { formatDate, formatTime, getDetailedCheckInStatus, getDetailedCheckOutStatus } from '@/lib/helpers';
import { STATUS_COLORS, CHECK_IN_STATUS_LABEL, CHECK_OUT_STATUS_LABEL } from '@/lib/constants';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Attendance } from '@/lib/types';
import { useEffect, useState, useCallback } from 'react';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Camera } from 'lucide-react';

// ── Helper localStorage Cache (TTL 30 hari untuk riwayat siswa) ───────────────
const PHOTO_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;

function getCachedPhoto(attendanceId: string, type: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = `photo_${attendanceId}_${type}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.timestamp > PHOTO_CACHE_TTL) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.url;
  } catch { return null; }
}

function setCachedPhoto(attendanceId: string, type: string, url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `photo_${attendanceId}_${type}`;
    localStorage.setItem(key, JSON.stringify({ url, timestamp: Date.now() }));
  } catch { /* localStorage penuh — abaikan */ }
}

// ── Komponen Utama ─────────────────────────────────────────────────────────────
export function AttendanceHistory() {
  const { user } = useAuth();
  const [history, setHistory] = useState<Attendance[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // State foto on-demand (lazy load)
  const [photoModal, setPhotoModal] = useState<{
    attendanceId: string; type: 'in' | 'out'; title: string;
    url: string | null; loading: boolean;
  } | null>(null);

  useEffect(() => {
    if (user) {
      getStudentAttendanceHistory(user.id)
        .then(data => setHistory(data))
        .finally(() => setIsLoading(false));
    }
  }, [user]);

  // ── Handler Lihat Foto On-Demand (dengan localStorage Cache) ──────────────
  const handleViewPhoto = useCallback(async (attendanceId: string, type: 'in' | 'out', title: string) => {
    // 1. Cek cache lokal dulu
    const cached = getCachedPhoto(attendanceId, type);
    if (cached) {
      setPhotoModal({ attendanceId, type, title, url: cached, loading: false });
      return;
    }

    // 2. Jika belum ada di cache, fetch on-demand dari Supabase
    setPhotoModal({ attendanceId, type, title, url: null, loading: true });
    try {
      const photos = await getAttendancePhotos(attendanceId);
      const rawUrl = type === 'in' ? photos.checkInPhoto : photos.checkOutPhoto;

      // Tambah transformasi thumbnail ImageKit jika URL dari ImageKit
      let finalUrl = rawUrl;
      if (rawUrl && rawUrl.startsWith('https://ik.imagekit.io')) {
        finalUrl = `${rawUrl}?tr=w-300,h-300,q-70`;
      }

      // Simpan ke localStorage cache
      if (finalUrl) setCachedPhoto(attendanceId, type, finalUrl);

      setPhotoModal({ attendanceId, type, title, url: finalUrl, loading: false });
    } catch (err) {
      console.error('Gagal memuat foto:', err);
      setPhotoModal({ attendanceId, type, title, url: null, loading: false });
    }
  }, []);

  if (!user) return null;

  return (
    <Card>
      <div className="p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Riwayat Absensi</h2>
        {isLoading ? (
          <div className="flex justify-center py-8"><CatLoader size="sm" label="Memuat riwayat..." /></div>
        ) : history.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">Belum ada riwayat absensi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Tanggal</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Check-in</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Foto In</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Check-out</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Foto Out</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Status Masuk</th>
                  <th className="text-left py-3 px-4 font-medium text-foreground/90">Status Keluar</th>
                </tr>
              </thead>
              <tbody>
                {history.map((record) => {
                  const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit', 'libur'].includes(record.status);
                  return (
                    <tr key={record.id} className="border-b border-border hover:bg-muted/40">
                      <td className="py-3 px-4">{formatDate(record.date)}</td>
                      <td className="py-3 px-4">{isLeave ? '---' : formatTime(record.checkInTime)}</td>
                      <td className="py-3 px-4">
                        {isLeave ? <span className="text-muted-foreground/70 text-xs">—</span> : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-[10px] px-2 border-primary/25 text-primary hover:bg-primary/5 cursor-pointer"
                            onClick={() => handleViewPhoto(record.id, 'in', `Foto Check-in - ${formatDate(record.date)}`)}
                          >
                            <Camera className="h-3 w-3 mr-1" />
                            Lihat
                          </Button>
                        )}
                      </td>
                      <td className="py-3 px-4">{isLeave ? '---' : formatTime(record.checkOutTime)}</td>
                      <td className="py-3 px-4">
                        {isLeave ? <span className="text-muted-foreground/70 text-xs">—</span> : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-[10px] px-2 border-orange-200 text-orange-700 hover:bg-orange-50 cursor-pointer"
                            onClick={() => handleViewPhoto(record.id, 'out', `Foto Check-out - ${formatDate(record.date)}`)}
                          >
                            <Camera className="h-3 w-3 mr-1" />
                            Lihat
                          </Button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isLeave ? (
                          <Badge className={STATUS_COLORS[record.status as keyof typeof STATUS_COLORS] || 'bg-muted/60 text-foreground'}>
                            {(CHECK_IN_STATUS_LABEL as any)[record.status] || record.status}
                          </Badge>
                        ) : (
                          <Badge className={STATUS_COLORS[getDetailedCheckInStatus(record.checkInTime)]}>
                            {CHECK_IN_STATUS_LABEL[getDetailedCheckInStatus(record.checkInTime)]}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isLeave ? (
                          <Badge className={STATUS_COLORS[record.status as keyof typeof STATUS_COLORS] || 'bg-muted/60 text-foreground'}>
                            {(CHECK_OUT_STATUS_LABEL as any)[record.status] || record.status}
                          </Badge>
                        ) : (
                          <Badge className={
                            STATUS_COLORS[getDetailedCheckOutStatus(record.checkOutTime)] ||
                            STATUS_COLORS['late_checkout' as keyof typeof STATUS_COLORS] ||
                            'bg-yellow-100 text-yellow-800'
                          }>
                            {(CHECK_OUT_STATUS_LABEL as any)[getDetailedCheckOutStatus(record.checkOutTime)] ||
                             getDetailedCheckOutStatus(record.checkOutTime)}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Photo View Dialog (On-Demand + localStorage Cache) */}
        <Dialog open={!!photoModal} onOpenChange={(open) => !open && setPhotoModal(null)}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Camera className="h-4 w-4" /> {photoModal?.title}
              </DialogTitle>
            </DialogHeader>
            <div className="rounded-lg overflow-hidden border border-border min-h-[200px] flex items-center justify-center">
              {photoModal?.loading ? (
                <div className="flex flex-col items-center gap-3 py-12">
                  <Spinner className="h-8 w-8" />
                  <p className="text-sm text-muted-foreground">Memuat foto...</p>
                </div>
              ) : photoModal?.url ? (
                <img
                  src={photoModal.url}
                  alt={photoModal.title}
                  className="w-full object-contain max-h-[70vh]"
                />
              ) : (
                <p className="text-center text-muted-foreground py-12">Foto tidak tersedia</p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Card>
  );
}
