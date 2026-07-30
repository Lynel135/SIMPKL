'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { User } from '@/lib/types';
import { Search } from 'lucide-react';
import { StudentSupervisorMap } from '@/lib/api-monitoring';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { addMassAttendanceAction } from '@/app/actions/holiday';

interface MassAttendanceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  students: User[];
  isSuperAdmin: boolean;
  adminId?: string;
  supervisorsMap: StudentSupervisorMap[];
}

export function MassAttendanceDialog({ 
  isOpen, 
  onClose, 
  onSuccess, 
  students, 
  isSuperAdmin, 
  adminId,
  supervisorsMap
}: MassAttendanceDialogProps) {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [status, setStatus] = useState<string>('libur');
  const [reason, setReason] = useState<string>('Libur bersama');
  const [checkInTime, setCheckInTime] = useState<string>('07:00');
  const [checkOutTime, setCheckOutTime] = useState<string>('16:00');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Auto-update reason based on status
  useEffect(() => {
    if (status === 'libur') setReason('Libur bersama');
    else if (status === 'on_time') setReason('Hadir PKL');
    else setReason('');
  }, [status]);

  // Filter students: if admin, only show students supervised by this admin
  const availableStudents = useMemo(() => {
    return students.filter(student => {
      if (isSuperAdmin) return true; // Super admin can select all
      
      const studentMap = supervisorsMap.find(m => m.studentUserId === student.id);
      const studentSupervisorIds = studentMap ? studentMap.supervisorUserIds : [];
      
      return adminId && studentSupervisorIds.includes(adminId);
    });
  }, [students, isSuperAdmin, adminId, supervisorsMap]);

  const filteredStudents = useMemo(() => {
    if (!searchQuery) return availableStudents;
    const lowerQuery = searchQuery.toLowerCase();
    return availableStudents.filter(
      s => s.fullName.toLowerCase().includes(lowerQuery) || 
           (s.nis && s.nis.toLowerCase().includes(lowerQuery))
    );
  }, [availableStudents, searchQuery]);

  const handleSubmit = async () => {
    if (!startDate || !endDate) {
      toast.error('Pilih rentang tanggal terlebih dahulu');
      return;
    }
    if (new Date(startDate) > new Date(endDate)) {
      toast.error('Tanggal mulai tidak boleh lebih dari tanggal akhir');
      return;
    }
    if (selectedStudentIds.length === 0) {
      toast.error('Pilih minimal satu siswa');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await addMassAttendanceAction(
        selectedStudentIds, 
        startDate, 
        endDate, 
        status, 
        reason,
        status === 'on_time' ? checkInTime : undefined,
        status === 'on_time' ? checkOutTime : undefined
      );
      if (!result.success) {
        throw new Error(result.error);
      }
      toast.success('Berhasil menandai absensi massal');
      onSuccess();
      onClose();
      // Reset form
      setStartDate('');
      setEndDate('');
      setSelectedStudentIds([]);
      setStatus('libur');
      setReason('Libur bersama');
      setCheckInTime('07:00');
      setCheckOutTime('16:00');
      setSearchQuery('');
    } catch (error: any) {
      toast.error(error.message || 'Gagal menyimpan data libur');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectAll = () => {
    if (selectedStudentIds.length === filteredStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map(s => s.id));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Tandai Absensi Massal</DialogTitle>
          <DialogDescription>
            Pilih tanggal, status (Izin/Sakit/Libur), dan siswa yang bersangkutan. Status ini akan langsung disetujui.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 flex-1 overflow-y-auto pr-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label>Dari Tanggal</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label>Sampai Tanggal</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 col-span-2">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_time">Hadir</SelectItem>
                  <SelectItem value="izin">Izin</SelectItem>
                  <SelectItem value="sakit">Sakit</SelectItem>
                  <SelectItem value="libur">Libur</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {status === 'on_time' && (
              <>
                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <Label>Jam Masuk</Label>
                  <Input
                    type="time"
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <Label>Jam Berangkat (Pulang)</Label>
                  <Input
                    type="time"
                    value={checkOutTime}
                    onChange={(e) => setCheckOutTime(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="space-y-2 col-span-2">
              <Label>Keterangan / Alasan</Label>
              <Input
                placeholder={status === 'libur' ? 'Contoh: Libur Perusahaan' : status === 'on_time' ? 'Contoh: Hadir PKL' : 'Contoh: Sakit tipes / Izin keluarga'}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
            <div className="flex justify-between items-center">
              <Label>Pilih Siswa ({selectedStudentIds.length} terpilih)</Label>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleSelectAll}
                className="h-7 text-xs text-blue-600 hover:text-blue-700"
              >
                {selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0 
                  ? 'Batal Pilih Semua' 
                  : 'Pilih Semua'}
              </Button>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Cari siswa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="border rounded-md max-h-[250px] overflow-y-auto mt-2 bg-gray-50/50 dark:bg-gray-900/50">
              {filteredStudents.length === 0 ? (
                <p className="text-sm text-center text-gray-500 py-6">
                  {searchQuery ? 'Siswa tidak ditemukan' : 'Tidak ada siswa yang tersedia'}
                </p>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredStudents.map(student => (
                    <label 
                      key={student.id} 
                      className="flex items-center gap-3 p-3 hover:bg-white dark:hover:bg-gray-800 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStudentIds(prev => [...prev, student.id]);
                          } else {
                            setSelectedStudentIds(prev => prev.filter(id => id !== student.id));
                          }
                        }}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4 cursor-pointer"
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {student.fullName}
                        </p>
                        <p className="text-xs text-gray-500">{student.nis}</p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Batal
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || !startDate || !endDate || selectedStudentIds.length === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Libur'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
