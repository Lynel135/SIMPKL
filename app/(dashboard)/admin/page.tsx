'use client';

import { OverviewCards } from '@/components/dashboard/admin/overview-cards';

export default function AdminDashboard() {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Dashboard Admin</h2>
        <p className="text-gray-600 mt-1">Kelola absensi dan siswa</p>
      </div>

      <OverviewCards />
    </div>
  );
}
