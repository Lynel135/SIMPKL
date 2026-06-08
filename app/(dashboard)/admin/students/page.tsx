'use client';

import { StudentsTable } from '@/components/dashboard/admin/students-table';

export default function StudentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Daftar Siswa</h2>
        <p className="text-gray-600 mt-1">Kelola data siswa magang dan Face ID</p>
      </div>

      <StudentsTable />
    </div>
  );
}
