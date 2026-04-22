'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { getSetting, updateSetting } from '@/lib/api';
import { Spinner } from '@/components/ui/spinner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Info } from 'lucide-react';

export default function SettingsPage() {
  const [requireApproval, setRequireApproval] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const val = await getSetting('require_leave_approval');
      if (val === 'true') {
        setRequireApproval(true);
      }
      setIsLoading(false);
    };
    fetchSettings();
  }, []);

  const handleToggle = async (checked: boolean) => {
    setIsSaving(true);
    setRequireApproval(checked);
    await updateSetting('require_leave_approval', checked ? 'true' : 'false');
    setIsSaving(false);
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
        <h1 className="text-2xl font-bold text-gray-900">Pengaturan Sistem</h1>
        <p className="text-gray-500">Kelola pengaturan global untuk aplikasi absen PKL.</p>
      </div>

      <Card className="p-6">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label className="text-base font-semibold">
                Persetujuan Admin Tersendiri untuk Izin / Sakit
              </Label>
              <p className="text-sm text-gray-500">
                Jika diaktifkan, maka kehadiran berstatus Izin atau Sakit dari siswa perlu disetujui 
                terlebih dahulu oleh Admin sebelum resmi disahkan sebagai absen Izin/Sakit. Sebaliknya, hal tersebut diatur otomatis.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {isSaving && <Spinner className="w-4 h-4 text-blue-600" />}
              <Switch
                checked={requireApproval}
                onCheckedChange={handleToggle}
                disabled={isSaving}
              />
            </div>
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>Informasi Pengaturan</AlertTitle>
            <AlertDescription>
              Status pengajuan (Izin / Sakit) akan ditampilkan dengan label "Pending" pada halaman Absensi Admin jika fitur ini aktif. 
            </AlertDescription>
          </Alert>
        </div>
      </Card>
    </div>
  );
}
