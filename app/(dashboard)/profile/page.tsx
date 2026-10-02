'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { supabase } from '@/lib/supabase/client';
import { getAllLocations } from '@/lib/api';
import { getStudentSupervisors } from '@/lib/api-monitoring';
import { Location, User as AppUser } from '@/lib/types';
import { Teacher } from '@/lib/types-monitoring';
import { toast } from 'sonner';
import { User, Mail, Shield, Key, AlertCircle, CheckCircle, GraduationCap, MapPin } from 'lucide-react';
import { PageHeader } from '@/components/dashboard/page-header';
import { IconTile, FaIcon } from '@/components/icons/brand-icon';
import { useStudentRewards } from '@/hooks/use-student-rewards';
import { cn } from '@/lib/utils';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const isStudent = user?.role === 'student';
  const { rewards } = useStudentRewards({
    userId: user?.id ?? '',
    enabled: isStudent,
    autoFetchData: isStudent,
  });
  // Identitas tier hanya untuk siswa dengan periode PKL aktif
  const showTier = isStudent && !!rewards && rewards.maxXp > 1;
  
  // States for student info
  const [locationName, setLocationName] = useState<string>('Memuat...');
  const [studentSupervisors, setStudentSupervisors] = useState<Teacher[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // States for change password form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    if (user.role === 'student') {
      setIsLoadingDetails(true);
      Promise.all([
        getAllLocations(),
        getStudentSupervisors(user.id)
      ]).then(([locations, supervisors]) => {
        // Find student location
        const loc = locations.find(l => l.id === user.locationId);
        setLocationName(loc ? loc.name : 'Belum Ditentukan');
        setStudentSupervisors(supervisors);
      }).catch(err => {
        console.error('Error loading profile details:', err);
        setLocationName('Gagal memuat');
      }).finally(() => {
        setIsLoadingDetails(false);
      });
    }
  }, [user]);

  if (!user) return null;

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'super_admin': return 'Super Admin';
      case 'admin': return 'Guru Pembimbing';
      case 'student': return 'Siswa Magang';
      default: return role;
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    // Validations
    if (!newPassword || !confirmPassword) {
      setErrorMsg('Semua field password wajib diisi.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password baru harus minimal 6 karakter.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setIsUpdating(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      setSuccessMsg('Password Anda berhasil diperbarui!');
      toast.success('Password berhasil diperbarui!');
      setNewPassword('');
      setConfirmPassword('');
      
      // Refresh context user data just in case
      await refreshUser();
    } catch (err: any) {
      console.error('Error updating password:', err);
      setErrorMsg(err.message || 'Gagal mengubah password. Silakan coba kembali.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader
        title="Profil Saya"
        description="Kelola detail akun Anda dan perbarui password keamanan Anda"
        kicker="Akun"
        icon={
          <IconTile tone="brand">
            <User className="h-5 w-5" />
          </IconTile>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Profile Card & Info */}
        <div className="md:col-span-2 space-y-6">
          <Card className="border border-border shadow-md">
            <CardHeader className="bg-muted/50 dark:bg-card/50 border-b border-border pb-4">
              <div className="flex items-center gap-4">
                <div
                  className={cn(
                    'h-16 w-16 rounded-full flex items-center justify-center font-extrabold text-2xl border-2',
                    showTier
                      ? cn(rewards!.tier.tile, rewards!.tier.text)
                      : 'bg-primary/10 text-primary border-primary',
                  )}
                >
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <CardTitle className="text-lg font-bold">{user.fullName}</CardTitle>
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25 capitalize">
                    {getRoleLabel(user.role)}
                  </span>
                  {showTier && (
                    <span
                      className={cn(
                        'ml-1.5 inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold border',
                        rewards!.tier.tile,
                        rewards!.tier.text,
                      )}
                    >
                      <FaIcon icon={rewards!.tier.icon} size="xs" />
                      Tier {rewards!.tier.name}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              
              {/* General Account Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-semibold block">Email</span>
                  <div className="flex items-center gap-2 text-sm text-foreground/90">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{user.email}</span>
                  </div>
                </div>
                
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground font-semibold block">Peran Sistem</span>
                  <div className="flex items-center gap-2 text-sm text-foreground/90">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    <span>{getRoleLabel(user.role)}</span>
                  </div>
                </div>

                {user.role === 'student' && (
                  <>
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground font-semibold block">Nomor Induk Siswa (NIS)</span>
                      <div className="flex items-center gap-2 text-sm text-foreground/90">
                        <GraduationCap className="h-4 w-4 text-muted-foreground" />
                        <span>{user.nis || '---'}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground font-semibold block">Kelas</span>
                      <div className="flex items-center gap-2 text-sm text-foreground/90">
                        <GraduationCap className="h-4 w-4 text-muted-foreground" />
                        <span>{user.class || '---'}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Student specific internship and advisors info */}
              {user.role === 'student' && (
                <div className="mt-6 pt-6 border-t border-border dark:border-border space-y-4">
                  <h4 className="text-sm font-bold text-foreground">Informasi Pelaksanaan PKL</h4>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground font-semibold block">Lokasi Magang</span>
                      <div className="flex items-center gap-2 text-sm text-foreground/90">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{isLoadingDetails ? 'Memuat lokasi...' : locationName}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground font-semibold block">Guru Pembimbing PKL</span>
                      <div className="text-sm text-foreground/90">
                        {isLoadingDetails ? (
                          <span className="text-muted-foreground">Memuat pembimbing...</span>
                        ) : studentSupervisors.length > 0 ? (
                          <div className="flex flex-col gap-1.5 mt-1">
                            {studentSupervisors.map((teacher) => (
                              <div key={teacher.id} className="bg-muted/40 border border-border rounded px-2.5 py-1 text-xs flex items-center justify-between">
                                <span className="font-semibold text-muted-foreground dark:text-muted-foreground">{teacher.fullName}</span>
                                <span className="text-muted-foreground font-normal">{teacher.email}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground italic text-xs">Belum ada pembimbing ditentukan</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </CardContent>
          </Card>
        </div>

        {/* Change Password Form */}
        <div className="md:col-span-1">
          <Card className="border border-border shadow-md">
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Key className="h-4 w-4 text-primary" />
                Ubah Password
              </CardTitle>
              <CardDescription className="text-xs">Ubah password akun login Anda di bawah</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                
                {errorMsg && (
                  <Alert variant="destructive" className="py-2.5">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
                  </Alert>
                )}

                {successMsg && (
                  <Alert className="bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-900/50 py-2.5 text-green-700 dark:text-green-400">
                    <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                    <AlertDescription className="text-xs">{successMsg}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="newPassword" className="text-xs font-semibold">Password Baru</Label>
                  <Input 
                    id="newPassword"
                    type="password"
                    placeholder="Min. 6 karakter"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isUpdating}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword" className="text-xs font-semibold">Konfirmasi Password Baru</Label>
                  <Input 
                    id="confirmPassword"
                    type="password"
                    placeholder="Ketik ulang password baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isUpdating}
                    required
                  />
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-white font-medium cursor-pointer text-xs h-9"
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <>
                      <Spinner className="mr-1.5 h-4 w-4 animate-spin text-white" />
                      Memproses...
                    </>
                  ) : (
                    'Perbarui Password'
                  )}
                </Button>

              </form>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
