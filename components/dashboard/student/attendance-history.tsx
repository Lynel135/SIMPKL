'use client';

import { useAuth } from '@/hooks/useAuth';
import { getStudentAttendanceHistory } from '@/lib/api';
import { formatDate, formatTime, getDetailedCheckInStatus, getDetailedCheckOutStatus } from '@/lib/helpers';
import { STATUS_COLORS, CHECK_IN_STATUS_LABEL, CHECK_OUT_STATUS_LABEL } from '@/lib/constants';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Attendance } from '@/lib/types';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Camera, X } from 'lucide-react';

// ── Komponen Thumbnail Foto ────────────────────────────────────────────────────
function PhotoThumbnail({ src, label }: { src: string | null | undefined; label: string }) {
  const [open, setOpen] = useState(false);

  if (!src) {
    return <span className="text-gray-300 text-xs">—</span>;
  }

  // Pastikan format data URL sudah benar
  const imgSrc = src.startsWith('data:') ? src : `data:image/jpeg;base64,${src}`;

  return (
    <>
      {/* Thumbnail kecil yang bisa diklik */}
      <button
        onClick={() => setOpen(true)}
        className="relative group rounded-md overflow-hidden border border-gray-200 hover:border-blue-400 transition-all w-10 h-10 flex-shrink-0"
        title={`Lihat foto ${label}`}
      >
        <img
          src={imgSrc}
          alt={label}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform"
          onError={(e) => {
            // Jika gagal load, tampilkan ikon kamera
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
          <Camera className="h-3 w-3 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
      </button>

      {/* Lightbox modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4" /> Foto {label}
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-lg overflow-hidden border border-gray-200">
            <img
              src={imgSrc}
              alt={label}
              className="w-full object-contain max-h-[70vh]"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Komponen Utama ─────────────────────────────────────────────────────────────
export function AttendanceHistory() {
  const { user } = useAuth();
  const [history, setHistory] = useState<Attendance[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      getStudentAttendanceHistory(user.id)
        .then(data => setHistory(data))
        .finally(() => setIsLoading(false));
    }
  }, [user]);

  if (!user) return null;

  return (
    <Card>
      <div className="p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Riwayat Absensi</h2>
        {isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : history.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">Belum ada riwayat absensi</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-200">
                <tr>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Tanggal</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Check-in</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Foto In</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Check-out</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Foto Out</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Status Masuk</th>
                  <th className="text-left py-3 px-4 font-medium text-gray-700">Status Keluar</th>
                </tr>
              </thead>
              <tbody>
                {history.map((record) => {
                  const isLeave = ['izin', 'sakit', 'pending_izin', 'pending_sakit'].includes(record.status);
                  return (
                    <tr key={record.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">{formatDate(record.date)}</td>
                      <td className="py-3 px-4">{isLeave ? '---' : formatTime(record.checkInTime)}</td>
                      <td className="py-3 px-4">
                        {isLeave ? <span className="text-gray-300 text-xs">—</span> : (
                          <PhotoThumbnail src={record.checkInPhoto} label="Check-in" />
                        )}
                      </td>
                      <td className="py-3 px-4">{isLeave ? '---' : formatTime(record.checkOutTime)}</td>
                      <td className="py-3 px-4">
                        {isLeave ? <span className="text-gray-300 text-xs">—</span> : (
                          <PhotoThumbnail src={record.checkOutPhoto} label="Check-out" />
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isLeave ? (
                          <Badge className={STATUS_COLORS[record.status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-800'}>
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
                          <span className="text-gray-400">-</span>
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
      </div>
    </Card>
  );
}
