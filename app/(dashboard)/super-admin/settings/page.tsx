'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { getSetting, updateSetting, cleanupPreviousMonthPhotos } from '@/lib/api';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Info, ScanFace, ClipboardCheck, Trash2 } from 'lucide-react';

export default function SettingsPage() {
  const [requireApproval, setRequireApproval] = useState(false);
  const [requireFaceId, setRequireFaceId] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState<string | null>(null); // key yang sedang disimpan
  const [isCleaning, setIsCleaning] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const [approvalVal, faceIdVal] = await Promise.all([
        getSetting('require_leave_approval'),
        getSetting('require_face_id'),
      ]);
      setRequireApproval(approvalVal === 'true');
      // Default ke false jika setting belum ada di database
      setRequireFaceId(faceIdVal === 'true');
      setIsLoading(false);
    };
    fetchSettings();
  }, []);

  const handleToggleApproval = async (checked: boolean) => {
    setIsSaving('approval');
    setRequireApproval(checked);
    await updateSetting('require_leave_approval', checked ? 'true' : 'false');
    setIsSaving(null);
  };

  const handleToggleFaceId = async (checked: boolean) => {
    setIsSaving('face_id');
    setRequireFaceId(checked);
    await updateSetting('require_face_id', checked ? 'true' : 'false');
    setIsSaving(null);
  };

  const handleCleanupPhotos = async () => {
    if (!confirm("Apakah Anda yakin ingin menghapus string foto absensi (base64) untuk bulan sebelumnya? Data teks absensi akan tetap dipertahankan.")) return;
    
    setIsCleaning(true);
    try {
      const today = new Date();
      // start of current month
      const startOfMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
      
      await cleanupPreviousMonthPhotos(startOfMonthStr);
      alert("Foto bulan sebelumnya berhasil dibersihkan dari database.");
    } catch (err) {
      alert("Gagal membersihkan foto: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsCleaning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Pengaturan Sistem</h1>
        <p className="text-gray-500 dark:text-gray-400">Kelola pengaturan global untuk aplikasi absen PKL.</p>
      </div>

      <Card className="p-6 space-y-8">
        {/* Setting 1: Persetujuan Izin/Sakit */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-2 bg-indigo-100 dark:bg-indigo-950 rounded-lg">
              <ClipboardCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="space-y-1">
              <Label className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Persetujuan Admin untuk Izin / Sakit
              </Label>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Jika diaktifkan, kehadiran berstatus Izin atau Sakit perlu disetujui oleh Admin
                sebelum resmi disahkan. Sebaliknya, status diatur otomatis.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            {isSaving === 'approval' && <Spinner className="w-4 h-4 text-blue-600" />}
            <Switch
              checked={requireApproval}
              onCheckedChange={handleToggleApproval}
              disabled={isSaving !== null}
            />
          </div>
        </div>

        <div className="border-t border-gray-100 dark:border-gray-800" />

        {/* Setting 2: Wajib Face ID */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-2 bg-violet-100 dark:bg-violet-950 rounded-lg">
              <ScanFace className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="space-y-1">
              <Label className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Wajib Verifikasi Face ID Terdaftar
              </Label>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Jika <span className="font-semibold text-violet-600 dark:text-violet-400">diaktifkan</span>:{' '}
                siswa wajib check-in & check-out menggunakan wajah yang sudah terdaftar di sistem (Face ID harus cocok).
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Jika <span className="font-semibold text-gray-600 dark:text-gray-400">dinonaktifkan</span>:{' '}
                sistem hanya mendeteksi bahwa objek di kamera adalah wajah manusia (bukan objek lain), 
                tanpa mencocokkan dengan database Face ID. Confidence minimal tetap 70%.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            {isSaving === 'face_id' && <Spinner className="w-4 h-4 text-violet-600" />}
            <Switch
              checked={requireFaceId}
              onCheckedChange={handleToggleFaceId}
              disabled={isSaving !== null}
            />
          </div>
        </div>

        <div className="border-t border-gray-100 dark:border-gray-800" />

        {/* Setting 3: Garbage Collection */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 p-2 bg-red-100 dark:bg-red-950 rounded-lg">
              <Trash2 className="h-5 w-5 text-red-600 dark:text-red-400" />
            </div>
            <div className="space-y-1">
              <Label className="text-base font-semibold text-gray-900 dark:text-gray-100">
                Pembersihan Foto Absensi Lama (Garbage Collection)
              </Label>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Fitur ini akan menghapus semua foto absensi (base64) yang tercatat sebelum bulan ini 
                (misal: jika sekarang bulan Juni, maka foto bulan Mei dan sebelumnya akan dihapus) untuk menghemat bandwidth dan penyimpanan. Data riwayat teks kehadiran tidak akan hilang.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <Button 
              variant="destructive" 
              onClick={handleCleanupPhotos} 
              disabled={isCleaning}
              className="cursor-pointer"
            >
              {isCleaning ? (
                <><Spinner className="w-4 h-4 mr-2 text-white animate-spin" /> Memproses...</>
              ) : (
                'Bersihkan Foto Bulan Lalu'
              )}
            </Button>
          </div>
        </div>
      </Card>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertTitle>Informasi Pengaturan</AlertTitle>
        <AlertDescription className="space-y-1">
          <p>
            <strong>Izin/Sakit:</strong> Status &ldquo;Pending&rdquo; akan muncul di halaman Absensi Admin jika fitur persetujuan aktif.
          </p>
          <p>
            <strong>Face ID:</strong> Minimal confidence deteksi wajah selalu 70% di kedua mode untuk mencegah manipulasi data.
            Model AI secara otomatis belajar dari setiap check-in/check-out untuk meningkatkan akurasi.
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
