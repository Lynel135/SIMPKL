'use client';

import { StudentsTable } from '@/components/dashboard/admin/students-table';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile } from '@/components/icons/brand-icon';
import { Users } from 'lucide-react';

export default function StudentsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Siswa"
        description="Kelola data siswa magang dan Face ID"
        kicker="Bimbingan"
        icon={
          <IconTile tone="brand">
            <Users className="h-5 w-5" />
          </IconTile>
        }
      />

      <StudentsTable />
    </div>
  );
}
