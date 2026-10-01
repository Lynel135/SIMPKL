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
import { Department } from '@/lib/types-monitoring';
import { toast } from 'sonner';

interface StudentFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  student?: User | null;
}

export function StudentForm({ isOpen, onClose, onSuccess, student }: StudentFormProps) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [nis, setNis] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [locationId, setLocationId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [supervisorIds, setSupervisorIds] = useState<string[]>([]);
  const [isFlexible, setIsFlexible] = useState(false);
  const [customCheckInTime, setCustomCheckInTime] = useState('');
  const [customCheckOutTime, setCustomCheckOutTime] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      getAllLocations().then(setLocations);
      import('@/lib/api').then(api => api.getAdmins().then(setSupervisors));
      import('@/lib/api-monitoring').then(m => m.getDepartments().then(setDepartments));

      if (student) {
        setFullName(student.fullName || '');
        setEmail(student.email || '');
        setNis(student.nis || '');
        setStudentClass(student.class || '');
        setLocationId(student.locationId || '');
        setIsFlexible(student.isFlexible || false);
        setCustomCheckInTime(student.customCheckInTime || '');
        setCustomCheckOutTime(student.customCheckOutTime || '');

        // Muat data department siswa
        import('@/lib/api-monitoring').then(m => {
          m.getStudentsMonitoring().then(students => {
            const found = students.find(s => s.userId === student.id);
            if (found?.departmentId) setDepartmentId(found.departmentId);
          });
        });

        // Muat data pembimbing ganda
        import('@/lib/api-monitoring').then(m => {
          m.getStudentSupervisors(student.id).then(sups => {
            setSupervisorIds(sups.map(s => s.userId));
          });
        });
      } else {
        setFullName('');
        setEmail('');
        setNis('');
        setStudentClass('');
        setLocationId('');
        setDepartmentId('');
        setSupervisorIds([]);
        setIsFlexible(false);
        setCustomCheckInTime('');
        setCustomCheckOutTime('');
      }
      setError('');
    }
  }, [isOpen, student]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName || !email || !nis || !studentClass || !locationId) {
      setError('Semua field wajib diisi (kecuali Jurusan bersifat opsional)');
      return;
    }

    setIsLoading(true);

    try {
      if (student) {
        // Mode EDIT Siswa
        const { updateUser } = await import('@/lib/api');
        const { assignStudentSupervisorsByUserIds, getStudentsMonitoring, updateStudentDepartment } = await import('@/lib/api-monitoring');

        await updateUser(student.id, {
          fullName,
          nis,
          class: studentClass,
          locationId,
          supervisorId: supervisorIds.length > 0 ? supervisorIds[0] : (null as any),
          isFlexible,
          customCheckInTime: customCheckInTime.trim() || null,
          customCheckOutTime: customCheckOutTime.trim() || null,
        });

        await assignStudentSupervisorsByUserIds(student.id, supervisorIds);

        // Update department jika dipilih
        if (departmentId !== undefined) {
          const monitoringStudents = await getStudentsMonitoring();
          const monitoringStudent = monitoringStudents.find(s => s.userId === student.id);
          if (monitoringStudent) {
            await updateStudentDepartment(monitoringStudent.id, departmentId || null);
          }
        }

        toast.success('Berhasil memperbarui data siswa');
      } else {
        // Mode TAMBAH Siswa baru
        const result = await createStudentAccount({
          email,
          fullName,
          nis,
          class: studentClass,
          locationId,
          supervisorIds: supervisorIds,
          isFlexible,
          customCheckInTime: customCheckInTime.trim() || null,
          customCheckOutTime: customCheckOutTime.trim() || null,
        });

        if (!result.success) throw new Error(result.error);

        // Setelah akun dibuat, set department jika dipilih
        if (departmentId && result.studentId) {
          const { updateStudentDepartment } = await import('@/lib/api-monitoring');
          await updateStudentDepartment(result.studentId, departmentId);
        }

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
      {/* max-h + overflow-y-auto agar tombol tidak terpotong di layar kecil */}
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{student ? 'Edit Data Siswa' : 'Tambah Murid Baru'}</DialogTitle>
          <DialogDescription>
            {student ? 'Ubah informasi detail siswa.' : 'Buat akun murid baru. Password default adalah demo123.'}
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
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={isLoading || !!student} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">NIS</label>
            <Input value={nis} onChange={(e) => setNis(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Kelas</label>
            <Input placeholder="Mis. XII RPL 1" value={studentClass} onChange={(e) => setStudentClass(e.target.value)} required disabled={isLoading} />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">
              Jurusan <span className="text-muted-foreground font-normal">(opsional)</span>
            </label>
            <Select value={departmentId || 'none'} onValueChange={(val) => setDepartmentId(val === 'none' ? '' : val)}>
              <SelectTrigger disabled={isLoading}>
                <SelectValue placeholder="Pilih Jurusan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Tidak ada jurusan —</SelectItem>
                {departments.map(dep => (
                  <SelectItem key={dep.id} value={dep.id}>{dep.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Lokasi PKL</label>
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

          {/* Jam Kerja Fleksibel */}
          <div className="flex items-start space-x-2 pt-1 pb-1">
            <input
              type="checkbox"
              id="is-flexible-checkbox"
              checked={isFlexible}
              onChange={(e) => {
                setIsFlexible(e.target.checked);
                if (e.target.checked) {
                  setCustomCheckInTime('');
                  setCustomCheckOutTime('');
                }
              }}
              disabled={isLoading}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer mt-0.5"
            />
            <div className="grid gap-1 leading-none">
              <label
                htmlFor="is-flexible-checkbox"
                className="text-sm font-semibold text-foreground/90 cursor-pointer select-none"
              >
                Jam Kerja Fleksibel
              </label>
              <p className="text-xs text-muted-foreground">
                Siswa dibebaskan dari batasan jam masuk/pulang absensi dan status keterlambatan.
              </p>
            </div>
          </div>

          {/* Custom Working Hours */}
          {!isFlexible && (
            <div className="grid grid-cols-2 gap-3 border border-border dark:border-border rounded-lg p-3 bg-muted/40/50 dark:bg-card/25">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Jam Masuk Kustom</label>
                <Input
                  type="time"
                  value={customCheckInTime}
                  onChange={(e) => setCustomCheckInTime(e.target.value)}
                  disabled={isLoading}
                  className="h-8 text-xs bg-white dark:bg-background"
                />
                <p className="text-[10px] text-muted-foreground">Kosongkan untuk default (08:00)</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Jam Pulang Kustom</label>
                <Input
                  type="time"
                  value={customCheckOutTime}
                  onChange={(e) => setCustomCheckOutTime(e.target.value)}
                  disabled={isLoading}
                  className="h-8 text-xs bg-white dark:bg-background"
                />
                <p className="text-[10px] text-muted-foreground">Kosongkan untuk default (14:15)</p>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground/90">Guru Pembimbing (Bisa pilih lebih dari 1)</label>
            <div className="border border-border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2 bg-white dark:bg-background">
              {supervisors.length === 0 ? (
                <p className="text-xs text-muted-foreground">Tidak ada guru pembimbing tersedia</p>
              ) : (
                supervisors.map((sup) => {
                  const isChecked = supervisorIds.includes(sup.id);
                  return (
                    <label
                      key={sup.id}
                      className="flex items-center gap-2.5 text-sm font-medium text-foreground/90 dark:text-muted-foreground hover:bg-muted/60 p-1 rounded cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSupervisorIds([...supervisorIds, sup.id]);
                          } else {
                            setSupervisorIds(supervisorIds.filter(id => id !== sup.id));
                          }
                        }}
                        disabled={isLoading}
                        className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                      />
                      <span>{sup.fullName}</span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>Batal</Button>
            <Button type="submit" disabled={isLoading} className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground text-white font-medium">
              {isLoading ? <><Spinner className="mr-2 h-4 w-4" /> Menyimpan...</> : (student ? 'Simpan Perubahan' : 'Tambah Murid')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
