'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { createAdminAccount } from '@/app/actions/auth';

interface AdminFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function AdminForm({ isOpen, onClose, onSuccess }: AdminFormProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'super_admin'>('admin');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName || !email || !role) {
      setError('Semua field wajib diisi');
      return;
    }

    setIsLoading(true);

    try {
      const result = await createAdminAccount({
        email,
        fullName,
        role,
      });

      if (!result.success) throw new Error(result.error);

      onSuccess();
      onClose();
      setFullName('');
      setEmail('');
      setRole('admin');
    } catch (err) {
      setError('Gagal membuat admin: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tambah Admin Baru</DialogTitle>
          <DialogDescription>
            Buat akun kelola baru. Password default adalah demo123.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Nama Lengkap</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Email Login</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Peran</label>
            <Select value={role} onValueChange={(v: 'admin'|'super_admin') => setRole(v)} required>
              <SelectTrigger disabled={isLoading}>
                <SelectValue placeholder="Pilih Peran" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin Biasa</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>Batal</Button>
            <Button type="submit" disabled={isLoading} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground">
              {isLoading ? <><Spinner className="mr-2 h-4 w-4" /> Menyimpan...</> : 'Tambah Pengguna'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
