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
import { 
  getStudentsMonitoring, 
  getDepartments, 
  getTeachers, 
  getAllTeacherStudents, 
  updateStudentDepartment, 
  assignStudentTeachers 
} from '@/lib/api-monitoring';
import { Users, GraduationCap, User, Edit2 } from 'lucide-react';
import { Student, Department, Teacher } from '@/lib/types-monitoring';

export default function StudentsCRUDPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [relations, setRelations] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState('none');
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  async function loadData() {
    try {
      const [studentsList, deptsList, teachersList, relationsList] = await Promise.all([
        getStudentsMonitoring(),
        getDepartments(),
        getTeachers(),
        getAllTeacherStudents()
      ]);
      setStudents(studentsList);
      setDepartments(deptsList);
      setTeachers(teachersList);
      setRelations(relationsList);
    } catch (error) {
      console.error(error);
      toast.error('Gagal memuat data siswa.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenEdit = (student: Student) => {
    const studentRels = relations.filter(r => r.student_id === student.id);
    
    setSelectedStudentId(student.id);
    setSelectedDeptId(student.departmentId || 'none');
    setSelectedTeacherIds(studentRels.map(r => r.teacher_id));
    setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) return;

    setIsSaving(true);
    const departmentIdVal = selectedDeptId === 'none' ? null : selectedDeptId;

    try {
      await Promise.all([
        updateStudentDepartment(selectedStudentId, departmentIdVal),
        assignStudentTeachers(selectedStudentId, selectedTeacherIds)
      ]);

      toast.success('Pengaturan siswa berhasil disimpan!');
      setIsOpen(false);
      setIsLoading(true);
      await loadData();
    } catch (error) {
      console.error(error);
      toast.error('Gagal menyimpan perubahan siswa.');
    } finally {
      setIsSaving(false);
    }
  };

  // Helper untuk mencari nama pembimbing siswa
  const getStudentTeacherNames = (studentId: string) => {
    const studentRels = relations.filter(r => r.student_id === studentId);
    if (studentRels.length === 0) return 'Belum Ditetapkan';
    const names = studentRels
      .map(r => {
        const teacherObj = teachers.find(t => t.id === r.teacher_id);
        return teacherObj ? teacherObj.fullName : null;
      })
      .filter(Boolean);
    return names.length > 0 ? names.join(', ') : 'Belum Ditetapkan';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Spinner className="h-8 w-8 text-blue-600 animate-spin" />
        <span className="ml-3 text-gray-500 text-sm">Memuat kelola siswa...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          Kelola Siswa PKL
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">Atur penempatan jurusan siswa dan hubungkan dengan Guru Pembimbing masing-masing</p>
      </div>

      <Card className="border border-gray-200 dark:border-gray-800 shadow-md">
        <CardContent className="p-0">
          {students.length > 0 ? (
            <Table>
              <TableHeader className="bg-gray-50 dark:bg-gray-900/50">
                <TableRow>
                  <TableHead className="font-semibold text-xs py-3.5 pl-6">Nama Siswa</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">NIS & Kelas</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Jurusan</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5">Guru Pembimbing</TableHead>
                  <TableHead className="font-semibold text-xs py-3.5 text-right pr-6">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-bold text-sm py-4 pl-6 flex items-center gap-2">
                      <User className="h-4.5 w-4.5 text-gray-400" />
                      <span>{s.fullName}</span>
                    </TableCell>
                    <TableCell className="text-sm py-4">
                      <p className="font-semibold">{s.nis || '---'}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{s.class || '---'}</p>
                    </TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-gray-700 dark:text-gray-300">
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="h-4 w-4 text-gray-400" />
                        <span>{s.departmentName || 'Tanpa Jurusan'}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm py-4 font-semibold text-blue-600 dark:text-blue-400">
                      {getStudentTeacherNames(s.id)}
                    </TableCell>
                    <TableCell className="py-4 text-right pr-6">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleOpenEdit(s)}
                        className="h-8 w-8 hover:text-blue-600 text-gray-400 cursor-pointer"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16 text-gray-455 text-sm">Belum ada siswa terdaftar.</div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Edit Penempatan */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Atur Penempatan Siswa</DialogTitle>
            <DialogDescription>
              Tentukan jurusan dan guru pembimbing untuk siswa ini.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            
            {/* Student Name Display */}
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nama Siswa</Label>
              <Input 
                value={students.find(s => s.id === selectedStudentId)?.fullName || ''} 
                disabled 
                className="bg-gray-100 dark:bg-gray-900" 
              />
            </div>

            {/* Department Select */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Jurusan Siswa</Label>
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

            {/* Teacher Multi-Select (Checkboxes) */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Guru Pembimbing PKL (Bisa pilih lebih dari 1)</Label>
              <div className="border border-gray-200 dark:border-gray-800 rounded-lg p-3 max-h-48 overflow-y-auto space-y-2 bg-white dark:bg-gray-950">
                {teachers.length === 0 ? (
                  <p className="text-xs text-gray-500">Tidak ada guru tersedia</p>
                ) : (
                  teachers.map((t) => {
                    const isChecked = selectedTeacherIds.includes(t.id);
                    return (
                      <label 
                        key={t.id} 
                        className="flex items-center gap-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-900 p-1.5 rounded cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTeacherIds([...selectedTeacherIds, t.id]);
                            } else {
                              setSelectedTeacherIds(selectedTeacherIds.filter(id => id !== t.id));
                            }
                          }}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                        />
                        <span>
                          {t.fullName} <span className="text-xs text-gray-400 font-normal">({t.departmentName || 'Tanpa Jurusan'})</span>
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)} className="cursor-pointer">
                Batal
              </Button>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700 cursor-pointer" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Spinner className="mr-1.5 h-4 w-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  'Simpan Penempatan'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
