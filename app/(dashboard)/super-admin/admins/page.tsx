'use client';

import { getAdmins } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';
import { CatLoader } from '@/components/feedback/cat-loader';
import { AdminForm } from '@/components/dashboard/super-admin/admin-form';
import { PageHeader } from '@/components/dashboard/page-header';
import { TableShell } from '@/components/dashboard/table-shell';
import { IconTile } from '@/components/icons/brand-icon';

export default function AdminsPage() {
  const [admins, setAdmins] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setIsLoading(true);
    getAdmins().then(data => {
      setAdmins(data);
      setIsLoading(false);
    });
  }, [refreshKey]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Admin"
        description="Kelola akun pengguna admin dan super admin sistem"
        kicker="Hak Akses"
        icon={
          <IconTile tone="brand">
            <Users className="h-5 w-5" />
          </IconTile>
        }
        actions={
          <Button onClick={() => setIsFormOpen(true)} className="cursor-pointer font-bold">
            <Plus className="h-4 w-4 mr-2" /> Tambah Admin
          </Button>
        }
      />

      <TableShell title="Daftar Admin Sistem">
        {isLoading ? (
          <div className="flex justify-center p-12"><CatLoader size="sm" label="Memuat admin..." /></div>
        ) : admins.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-12">
            Tidak ada admin yang terdaftar.
          </p>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama</TableHead>
                <TableHead className="font-semibold text-xs py-3.5">Email</TableHead>
                <TableHead className="font-semibold text-xs py-3.5 pr-6 text-right">Peran</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((admin) => (
                <TableRow key={admin.id}>
                  <TableCell className="py-4 pl-6 font-semibold text-foreground">
                    {admin.fullName}
                  </TableCell>
                  <TableCell className="py-4 text-muted-foreground text-sm">
                    {admin.email}
                  </TableCell>
                  <TableCell className="py-4 pr-6 text-right">
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        admin.role === 'super_admin'
                          ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-900'
                          : 'bg-primary/10 text-primary border-primary/20'
                      }`}
                    >
                      {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableShell>
      
      <AdminForm 
        isOpen={isFormOpen} 
        onClose={() => setIsFormOpen(false)} 
        onSuccess={() => setRefreshKey(prev => prev + 1)} 
      />
    </div>
  );
}
