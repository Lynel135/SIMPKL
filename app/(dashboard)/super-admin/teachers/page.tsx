'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { 
  Select as UISelect, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { toast } from 'sonner';
import { getTeachers, getDepartments, addTeacher, updateTeacher, deleteTeacher } from '@/lib/api-monitoring';
import { getAdmins } from '@/lib/api'; // Ambil dari API bawaan
import { Users, GraduationCap, Plus, Edit2, Trash2 } from 'lucide-react';
import { Teacher, Department } from '@/lib/types-monitoring';
import { User } from '@/lib/types';

export default function TeachersCRUDPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('none');
  const [editId, setEditId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const [teachersList, deptsList, adminsList] = await Promise.all([
          getTeachers(),
          getDepartments(),
          getAdmins()
        ]);
        setTeachers(teachersList);
        setDepartments(deptsList);
        setAdminUsers(adminsList);
      } catch (error) {
        console.error(error);
        toast.error('Gagal memuat data guru pembimbing.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  // Filter admin users yang belum menjadi guru pembimbing (untuk penautan baru)
  const unlinkedAdmins = adminUsers.filter(admin => 
    admin.role === 'admin' && !teachers.some(t => t.userId === admin.id)
  );

  const handleOpenAdd = () => {
    setEditId(null);
    setSelectedUserId('');
    setSelectedDeptId('none');
    if (unlinkedAdmins.length === 0) {
      toast.info('Semua admin (guru) sudah terhubung ke data pembimbing.');
      return;
    }
    setSelectedUserId(unlinkedAdmins[0].id);
    setIsOpen(true);
  };

  const handleOpenEdit = (t: Teacher) => {
    setEditId(t.id);
    setSelectedUserId(t.userId);
    setSelectedDeptId(t.departmentId || 'none');
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error('Akun pengguna guru pembimbing wajib dipilih.');
      return;
    }

    setIsSaving(true);
    const departmentIdVal = selectedDeptId === 'none' ? null : selectedDeptId;

    try {
      if (editId) {
        await updateTeacher(editId, departmentIdVal);
        toast.success('Jurusan guru berhasil diperbarui!');
      } else {
        await addTeacher(selectedUserId, departmentIdVal);
        toast.success('Guru pembimbing baru berhasil didaftarkan!');
      }

      const list = await getTeachers();
      setTeachers(list);
      setIsOpen(false);
      setEditId(null);
    } catch (error) {
      console.error(error);
      toast.error('Gagal menautkan guru pembimbing.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus guru pembimbing ini? Akun login guru tidak akan terhapus, namun data bimbingan siswa akan terputus.')) return;

    try {
      await deleteTeacher(id);
      toast.success('Guru pembimbing berhasil dilepas.');
      const list = await getTeachers();
      setTeachers(list);
    } catch (error) {
      console.error(error);
      toast.error('Gagal mencabut guru pembimbing.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-primary animate-spin" />
        <span className="ml-3 text-muted-foreground text-sm">Memuat kelola guru...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Kelola Guru Pembimbing
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Daftarkan Guru Pembimbing PKL dan tautkan ke jurusan masing-masing</p>
        </div>
        <Button onClick={handleOpenAdd} className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer text-xs h-9">
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Guru
        </Button>
      </div>

      <Card className="border border-border shadow-md">
        <CardContent className="p-0">
          {teachers.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/40/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Guru</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Email</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Jurusan</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6 flex items-center gap-2">
                      <Users className="h-4.5 w-4.5 text-muted-foreground" />
                      <span>{t.fullName}</span>
                    </TableCell>
                    <TableCell className="text-sm py-4 text-muted-foreground">{t.email}</TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-foreground/90">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="h-4 w-4 text-muted-foreground" />
                        <span>{t.departmentName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleOpenEdit(t)}
                          className="h-8 w-8 hover:text-primary text-muted-foreground cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDelete(t.id)}
                          className="h-8 w-8 hover:text-rose-600 text-muted-foreground cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16 text-muted-foreground text-sm flex flex-col items-center justify-center gap-2">
              <Users className="h-10 w-10 text-muted-foreground/70" />
              <p className="font-bold">Belum ada guru pembimbing terdaftar.</p>
              <p className="text-xs text-muted-foreground">Klik "Tambah Guru" untuk menautkan akun guru.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add/Edit */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editId ? 'Sunting Guru Pembimbing' : 'Tautkan Guru Pembimbing Baru'}</DialogTitle>
            <DialogDescription>
              Pilih akun guru dan hubungkan ke jurusan sekolah.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            
            {/* User Account Select */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Pilih Akun Guru</Label>
              {editId ? (
                <Input value={teachers.find(t => t.id === editId)?.fullName || ''} disabled className="bg-muted/60 dark:bg-card" />
              ) : (
                <UISelect value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih Akun..." />
                  </SelectTrigger>
                  <SelectContent>
                    {unlinkedAdmins.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.fullName} ({user.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UISelect>
              )}
            </div>

            {/* Department Select */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tautkan ke Jurusan</Label>
              <UISelect value={selectedDeptId} onValueChange={setSelectedDeptId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih Jurusan..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa Jurusan (Umum)</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </UISelect>
            </div>

            <div className="pt-4 border-t border-border flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="cursor-pointer">
                Batal
              </Button>
              <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Spinner className="mr-1.5 h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Penautan'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
