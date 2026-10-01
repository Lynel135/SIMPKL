'use client';

import { AttendanceRecords } from '@/components/dashboard/admin/attendance-records';

export default function AttendancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Catatan Absensi</h2>
        <p className="text-muted-foreground mt-1">Lihat riwayat absensi semua siswa</p>
      </div>

      <AttendanceRecords />
    </div>
  );
}
