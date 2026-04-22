'use client';

import { AttendanceRecords } from '@/components/dashboard/admin/attendance-records';

export default function AttendancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Catatan Absensi</h2>
        <p className="text-gray-600 mt-1">Lihat riwayat absensi semua siswa</p>
      </div>

      <AttendanceRecords />
    </div>
  );
}
