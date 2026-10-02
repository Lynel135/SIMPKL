'use client';

import { AttendanceRecords } from '@/components/dashboard/admin/attendance-records';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { CheckSquare } from 'lucide-react';

export default function AttendancePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Catatan Absensi"
        description="Lihat riwayat absensi semua siswa"
        kicker="Kehadiran"
        icon={
          <IconTile tone="brand">
            <CheckSquare className="h-5 w-5" />
          </IconTile>
        }
      />

      <AttendanceRecords />
    </div>
  );
}
