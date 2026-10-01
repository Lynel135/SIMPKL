'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { getAttendanceByStudentAndDate, addAttendance, updateAttendance } from '@/lib/api';
import { getCurrentDateString } from '@/lib/helpers';
import { User, AttendanceStatus } from '@/lib/types';
import { toast } from 'sonner';

interface ManualAttendanceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: User | null;
  onSuccess?: () => void;
}

export function ManualAttendanceDialog({
  isOpen,
  onClose,
  student,
  onSuccess,
}: ManualAttendanceDialogProps) {
  const [date, setDate] = useState(getCurrentDateString());
  const [status, setStatus] = useState<AttendanceStatus>('on_time');
  const [checkInTime, setCheckInTime] = useState('07:00');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [reason, setReason] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Muat data absensi jika tanggal atau murid berubah
  useEffect(() => {
    if (!isOpen || !student) return;

    let active = true;
    setIsLoading(true);
    setError('');

    getAttendanceByStudentAndDate(student.id, date)
      .then((existing) => {
        if (!active) return;
        if (existing) {
          setStatus(existing.status);
          setCheckInTime(existing.checkInTime ? existing.checkInTime.slice(0, 5) : '07:00');
          setCheckOutTime(existing.checkOutTime ? existing.checkOutTime.slice(0, 5) : '');
          setReason(existing.reason || '');
          setExistingId(existing.id);
        } else {
          // Set default values jika belum ada data
          setStatus('on_time');
          setCheckInTime('07:00');
          setCheckOutTime('');
          setReason('');
          setExistingId(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error("Gagal memuat absensi lama:", err);
        setError("Gagal mengambil riwayat kehadiran siswa pada tanggal tersebut.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, student, date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;

    const isPresent = status === 'on_time' || status === 'late';
    
    // Validasi alasan untuk izin/sakit
    if ((status === 'izin' || status === 'sakit') && !reason.trim()) {
      setError('Keterangan wajib diisi untuk siswa izin atau sakit.');
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      const updates: any = {
        status,
        reason: reason || null,
      };

      if (isPresent) {
        updates.checkInTime = `${checkInTime}:00`;
        updates.checkOutTime = checkOutTime ? `${checkOutTime}:00` : null;
      } else {
        // Kosongkan detail check-in/out jika izin, sakit, atau alpa
        updates.checkInTime = null;
        updates.checkOutTime = null;
        updates.checkInPhoto = null;
        updates.checkOutPhoto = null;
        updates.checkInLat = null;
        updates.checkInLng = null;
        updates.checkOutLat = null;
        updates.checkOutLng = null;
      }

      if (existingId) {
        await updateAttendance(existingId, updates);
        toast.success(`Absensi untuk ${student.fullName} berhasil diperbarui.`);
      } else {
        await addAttendance({
          studentId: student.id,
          date,
          status,
          checkInTime: isPresent ? `${checkInTime}:00` : undefined,
          checkOutTime: isPresent && checkOutTime ? `${checkOutTime}:00` : undefined,
          reason: reason || undefined,
        });
        toast.success(`Absensi untuk ${student.fullName} berhasil ditambahkan.`);
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Gagal menyimpan absensi manual.');
    } finally {
      setIsSaving(false);
    }
  };

  const isPresent = status === 'on_time' || status === 'late';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Absen Manual</DialogTitle>
          <DialogDescription>
            Input atau ubah absensi untuk <strong>{student?.fullName}</strong>.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive" className="py-2">
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-8 space-y-2">
            <Spinner className="h-6 w-6 text-primary animate-spin" />
            <span className="text-xs text-muted-foreground">Memuat riwayat tanggal absensi...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            {/* Input Tanggal */}
            <div className="space-y-1">
              <Label htmlFor="date">Tanggal</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isSaving}
                required
              />
            </div>

            {/* Status Kehadiran */}
            <div className="space-y-1">
              <Label htmlFor="status">Status</Label>
              <Select
                value={status}
                onValueChange={(val: AttendanceStatus) => setStatus(val)}
                disabled={isSaving}
              >
                <SelectTrigger id="status">
                  <SelectValue placeholder="Pilih status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_time">Hadir (Tepat Waktu)</SelectItem>
                  <SelectItem value="late">Hadir (Terlambat)</SelectItem>
                  <SelectItem value="izin">Izin</SelectItem>
                  <SelectItem value="sakit">Sakit</SelectItem>
                  <SelectItem value="libur">Libur</SelectItem>
                  <SelectItem value="absent">Alpa / Tidak Hadir</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Form Waktu Jam Masuk / Keluar jika hadir */}
            {isPresent && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="checkInTime">Jam Masuk</Label>
                  <Input
                    id="checkInTime"
                    type="time"
                    value={checkInTime}
                    onChange={(e) => setCheckInTime(e.target.value)}
                    disabled={isSaving}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="checkOutTime">Jam Pulang</Label>
                  <Input
                    id="checkOutTime"
                    type="time"
                    value={checkOutTime}
                    onChange={(e) => setCheckOutTime(e.target.value)}
                    placeholder="--:--"
                    disabled={isSaving}
                  />
                </div>
              </div>
            )}

            {/* Keterangan / Alasan */}
            <div className="space-y-1">
              <Label htmlFor="reason">
                Keterangan {(status === 'izin' || status === 'sakit') && <span className="text-red-500">*</span>}
              </Label>
              <Textarea
                id="reason"
                placeholder={
                  status === 'izin' || status === 'sakit'
                    ? 'Jelaskan alasan izin / sakit siswa...'
                    : 'Keterangan tambahan (opsional)...'
                }
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSaving}
                rows={3}
                required={status === 'izin' || status === 'sakit'}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSaving}
              >
                Batal
              </Button>
              <Button
                type="submit"
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-white"
                disabled={isSaving}
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Absensi'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
