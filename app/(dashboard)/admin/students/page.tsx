'use client';

import { StudentsTable } from '@/components/dashboard/admin/students-table';

export default function StudentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Daftar Siswa</h2>
        <p className="text-muted-foreground mt-1">Kelola data siswa magang dan Face ID</p>
      </div>

      <StudentsTable />
    </div>
  );
}
