'use client';

import { useState, useEffect } from 'react';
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
import { createStudentAccount } from '@/app/actions/auth';
import { getAllLocations } from '@/lib/api';
import { Location, User } from '@/lib/types';
import { toast } from 'sonner';

interface StudentFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  student?: User | null; // Ditambahkan untuk mode Edit
}

export function StudentForm({ isOpen, onClose, onSuccess, student }: StudentFormProps) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [nis, setNis] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [locationId, setLocationId] = useState('');
  const [supervisorId, setSupervisorId] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      getAllLocations().then(setLocations);
      import('@/lib/api').then(api => api.getAdmins().then(setSupervisors));

      if (student) {
        setFullName(student.fullName || '');
        setEmail(student.email || '');
        setNis(student.nis || '');
        setStudentClass(student.class || '');
        setLocationId(student.locationId || '');
        setSupervisorId(student.supervisorId || 'none');
      } else {
        setFullName('');
        setEmail('');
        setNis('');
        setStudentClass('');
        setLocationId('');
        setSupervisorId('none');
      }
    }
  }, [isOpen, student]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName || !email || !nis || !studentClass || !locationId) {
      setError('Semua field wajib diisi');
      return;
    }

    setIsLoading(true);

    try {
      if (student) {
        // Mode EDIT Siswa
        const { updateUser } = await import('@/lib/api');
        await updateUser(student.id, {
          fullName,
          nis,
          class: studentClass,
          locationId,
          supervisorId: supervisorId && supervisorId !== 'none' ? supervisorId : (null as any),
        });
        toast.success('Berhasil memperbarui data siswa');
      } else {
        // Mode TAMBAH Siswa baru
        const result = await createStudentAccount({
          email,
          fullName,
          nis,
          class: studentClass,
          locationId,
          supervisorId: supervisorId && supervisorId !== 'none' ? supervisorId : undefined,
        });

        if (!result.success) throw new Error(result.error);
        toast.success('Berhasil membuat akun murid');
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError('Gagal menyimpan data siswa: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{student ? 'Edit Data Siswa' : 'Tambah Murid Baru'}</DialogTitle>
          <DialogDescription>
            {student ? 'Ubah informasi detail siswa.' : 'Buat akun murid baru. Password default adalah demo123.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Nama Lengkap</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Email Login</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading || !!student} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">NIS</label>
            <Input value={nis} onChange={(e) => setNis(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Kelas</label>
            <Input placeholder="Mis. XII RPL 1" value={studentClass} onChange={(e) => setStudentClass(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Lokasi PKL</label>
            <Select value={locationId} onValueChange={setLocationId} required>
              <SelectTrigger disabled={isLoading}>
                <SelectValue placeholder="Pilih Lokasi" />
              </SelectTrigger>
              <SelectContent>
                {locations.map(loc => (
                  <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Guru Pembimbing</label>
            <Select value={supervisorId} onValueChange={setSupervisorId}>
              <SelectTrigger disabled={isLoading}>
                <SelectValue placeholder="Pilih Guru Pembimbing (Opsional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Tanpa Pembimbing</SelectItem>
                {supervisors.map(sup => (
                  <SelectItem key={sup.id} value={sup.id}>{sup.fullName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>Batal</Button>
            <Button type="submit" disabled={isLoading} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium">
              {isLoading ? <><Spinner className="mr-2 h-4 w-4" /> Menyimpan...</> : (student ? 'Simpan Perubahan' : 'Tambah Murid')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
