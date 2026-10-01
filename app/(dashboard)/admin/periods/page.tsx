'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  Select as UISelect, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  getTeacherByUserId, 
  getTeacherStudents, 
  getPKLAssignmentsByTeacher, 
  addPKLAssignment, 
  updatePKLAssignment, 
  deletePKLAssignment 
} from '@/lib/api-monitoring';
import { formatDate } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { Calendar, Building2, Plus, Edit2, Trash2, ShieldAlert } from 'lucide-react';
import { Teacher, TeacherStudent, PKLAssignment } from '@/lib/types-monitoring';

export default function PKLPeriodsPage() {
  const { user } = useAuth();
  
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [teacherStudents, setTeacherStudents] = useState<TeacherStudent[]>([]);
  const [assignments, setAssignments] = useState<PKLAssignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal states
  const [isOpen, setIsOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<PKLAssignment['status']>('Active');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (!user) return;
      try {
        const teacherProfile = await getTeacherByUserId(user.id);
        if (teacherProfile) {
          setTeacher(teacherProfile);
          
          const [studentsList, assignmentsList] = await Promise.all([
            getTeacherStudents(teacherProfile.id),
            getPKLAssignmentsByTeacher(teacherProfile.id)
          ]);

          setTeacherStudents(studentsList);
          setAssignments(assignmentsList);
        }
      } catch (error) {
        console.error('Error loading periods data:', error);
        toast.error('Gagal memuat data periode PKL.');
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [user]);

  // Auto-fill companyName berdasarkan lokasi PKL siswa terpilih
  useEffect(() => {
    if (!studentId) return;
    const selectedStudent = teacherStudents.find(ts => ts.studentId === studentId);
    if (selectedStudent?.locationName) {
      setCompanyName(selectedStudent.locationName);
    }
  }, [studentId, teacherStudents]);

  // Cari murid bimbingan yang belum diberi penugasan PKL (untuk form tambah)
  const unassignedStudents = teacherStudents.filter(ts => 
    !assignments.some(a => a.studentId === ts.studentId) || (editId && assignments.find(a => a.id === editId)?.studentId === ts.studentId)
  );

  const resetForm = () => {
    setEditId(null);
    setStudentId('');
    setCompanyName('');
    setStartDate('');
    setEndDate('');
    setStatus('Active');
  };

  const handleOpenAddModal = () => {
    resetForm();
    if (teacherStudents.length === 0) {
      toast.error('Anda belum memiliki siswa bimbingan. Silakan hubungi Super Admin untuk menambahkan siswa bimbingan ke akun Anda.');
      return;
    }
    if (unassignedStudents.length === 0) {
      toast.info('Semua siswa bimbingan Anda sudah memiliki penugasan PKL.');
      return;
    }
    setStudentId(unassignedStudents[0].studentId);
    setIsOpen(true);
  };

  const handleOpenEditModal = (assignment: PKLAssignment) => {
    setEditId(assignment.id);
    setStudentId(assignment.studentId);
    setCompanyName(assignment.companyName);
    setStartDate(assignment.startDate);
    setEndDate(assignment.endDate);
    setStatus(assignment.status);
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacher) return;

    if (!studentId) {
      toast.error('Siswa wajib dipilih.');
      return;
    }
    if (!companyName.trim()) {
      toast.error('Nama instansi/perusahaan wajib diisi.');
      return;
    }
    if (!startDate || !endDate) {
      toast.error('Tanggal mulai dan selesai wajib diisi.');
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      toast.error('Tanggal mulai tidak boleh melebihi tanggal selesai.');
      return;
    }

    setIsSaving(true);
    try {
      if (editId) {
        // Edit Assignment
        await updatePKLAssignment(editId, {
          companyName: companyName.trim(),
          startDate,
          endDate,
          status
        });
        toast.success('Periode PKL berhasil diperbarui!');
      } else {
        // Add Assignment
        await addPKLAssignment(
          studentId,
          teacher.id,
          companyName.trim(),
          startDate,
          endDate,
          status
        );
        toast.success('Periode PKL baru berhasil disimpan!');
      }

      // Refresh list assignments
      const assignmentsList = await getPKLAssignmentsByTeacher(teacher.id);
      setAssignments(assignmentsList);
      setIsOpen(false);
      resetForm();
    } catch (error) {
      console.error('Error saving PKL assignment:', error);
      toast.error('Gagal menyimpan penugasan PKL.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!teacher || !confirm('Apakah Anda yakin ingin menghapus periode PKL siswa ini? Semua data jurnal siswa ini akan tetap ada namun status pengerjaan wajibnya akan terpengaruh.')) return;

    try {
      await deletePKLAssignment(id);
      toast.success('Penugasan PKL berhasil dihapus.');
      
      const assignmentsList = await getPKLAssignmentsByTeacher(teacher.id);
      setAssignments(assignmentsList);
    } catch (error) {
      console.error('Error deleting assignment:', error);
      toast.error('Gagal menghapus penugasan.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-primary animate-spin" />
        <span className="ml-3 text-muted-foreground text-sm">Memuat kelola periode...</span>
      </div>
    );
  }

  if (!teacher) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Kelola Periode PKL Siswa
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Tugaskan siswa bimbingan Anda ke instansi magang beserta rentang tanggalnya</p>
        </div>
        <Button onClick={handleOpenAddModal} className="bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer text-xs h-9">
          <Plus className="h-4 w-4 mr-1.5" /> Tambah Penugasan
        </Button>
      </div>

      {/* Table Card */}
      <Card className="border border-border shadow-md">
        <CardContent className="p-0">
          {assignments.length > 0 ? (
            <Table>
              <TableHeader className="bg-muted/40/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Siswa</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">NIS & Kelas</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Perusahaan / Instansi</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Rentang Tanggal</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Status</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((assign) => (
                  <TableRow key={assign.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6">{assign.studentName}</TableCell>
                    <TableCell className="text-sm py-4">
                      <p className="text-foreground dark:text-foreground font-semibold">{assign.nis || '---'}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{assign.class || '---'}</p>
                    </TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-muted-foreground dark:text-muted-foreground/70">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                        <span>{assign.companyName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm py-4 font-medium text-muted-foreground">
                      {formatDate(assign.startDate)} - {formatDate(assign.endDate)}
                    </TableCell>
                    <TableCell className="py-4">
                      <Badge className={cn(
                        "capitalize text-[10px] font-semibold px-2 py-0.5 rounded-full",
                        assign.status === 'Active' && "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900",
                        assign.status === 'Completed' && "bg-primary/10 text-blue-800 dark:bg-primary/15 dark:text-primary border border-primary/25 dark:border-blue-900",
                        assign.status === 'Suspended' && "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-400 border border-rose-200 dark:border-rose-900"
                      )}>
                        {assign.status === 'Active' && 'Aktif'}
                        {assign.status === 'Completed' && 'Selesai'}
                        {assign.status === 'Suspended' && 'Ditangguhkan'}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleOpenEditModal(assign)}
                          className="h-8 w-8 hover:text-primary text-muted-foreground cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDelete(assign.id)}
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
              <Calendar className="h-10 w-10 text-muted-foreground/70" />
              <p className="font-bold">Belum ada periode PKL dikonfigurasi.</p>
              <p className="text-xs text-muted-foreground">Klik "Tambah Penugasan" untuk mulai mengkonfigurasi.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add/Edit */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Penugasan PKL' : 'Tambah Penugasan PKL Baru'}</DialogTitle>
            <DialogDescription>
              Silakan lengkapi data penugasan PKL siswa bimbingan Anda di bawah ini.
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            
            {/* Student Dropdown */}
            <div className="space-y-1.5">
              <Label htmlFor="student" className="text-xs font-semibold">Siswa Bimbingan</Label>
              {editId ? (
                // Readonly display name during edit
                <Input 
                  value={assignments.find(a => a.id === editId)?.studentName || ''} 
                  disabled 
                  className="bg-muted/60 dark:bg-card" 
                />
              ) : (
                <UISelect value={studentId} onValueChange={setStudentId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih Siswa..." />
                  </SelectTrigger>
                  <SelectContent>
                    {unassignedStudents.map((ts) => (
                      <SelectItem key={ts.studentId} value={ts.studentId}>
                        {ts.studentName} ({ts.studentClass})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </UISelect>
              )}
            </div>

            {/* Company Name */}
            <div className="space-y-1.5">
              <Label htmlFor="company" className="text-xs font-semibold">Nama Instansi / Perusahaan</Label>
              <Input
                id="company"
                placeholder="Contoh: PT. Digital Nusantara"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                disabled={!!(studentId && teacherStudents.find(ts => ts.studentId === studentId)?.locationName)}
                className={cn(
                  studentId && teacherStudents.find(ts => ts.studentId === studentId)?.locationName 
                    ? "bg-border-border dark:bg-card cursor-not-allowed font-medium text-foreground/90" 
                    : ""
                )}
              />
              {studentId && teacherStudents.find(ts => ts.studentId === studentId)?.locationName ? (
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  ✓ Diisi otomatis sesuai Lokasi PKL siswa.
                </p>
              ) : (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                  ⚠ Siswa ini belum memiliki Lokasi PKL. Silakan isi manual atau hubungi Admin untuk setting lokasi siswa.
                </p>
              )}
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="start" className="text-xs font-semibold">Tanggal Mulai</Label>
                <Input
                  id="start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="end" className="text-xs font-semibold">Tanggal Selesai</Label>
                <Input
                  id="end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Status Select */}
            <div className="space-y-1.5">
              <Label htmlFor="status" className="text-xs font-semibold">Status Periode PKL</Label>
              <UISelect value={status} onValueChange={(val: any) => setStatus(val)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Aktif (Wajib Jurnal)</SelectItem>
                  <SelectItem value="Completed">Selesai (Completed)</SelectItem>
                  <SelectItem value="Suspended">Ditangguhkan (Suspended)</SelectItem>
                </SelectContent>
              </UISelect>
            </div>

            {/* Action Buttons */}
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
                  'Simpan Penugasan'
                )}
              </Button>
            </div>

          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
